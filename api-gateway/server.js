require("dotenv").config({ quiet: true });

const express = require("express");
const rateLimit = require("express-rate-limit");
const { createProxyMiddleware } = require("http-proxy-middleware");

const {
    stripIdentityHeaders,
    checkAccess
} = require("./middleware/authMiddleware");
const { requestLogger } = require("./utils/fileLogger");

const app = express();
const PORT = process.env.PORT || 3000;

app.disable("x-powered-by");

// Behind the Kubernetes Ingress (nginx) the real client IP arrives in
// X-Forwarded-For. TRUST_PROXY=1 tells Express to trust ONE proxy hop,
// so the login rate limiter counts per client instead of per Ingress.
if (process.env.TRUST_PROXY) {
    app.set("trust proxy", Number(process.env.TRUST_PROXY) || 1);
}

// Request log (method, path, status, time) -> console + shared volume
app.use(requestLogger);

// Remove any identity headers the client tries to send
app.use(stripIdentityHeaders);

// Gateway Test

app.get("/", (req, res) => {
    res.json({
        message: "English Online Learning Platform - API Gateway is working",
        services: {
            registration: "/register",
            login: "/auth",
            course: "/course  (load balanced)",
            lesson: "/lesson  (load balanced)"
        }
    });
});

app.get("/health", (req, res) => {
    res.json({ service: "api-gateway", status: "UP" });
});

// Brute-force protection for login
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.LOGIN_RATE_LIMIT) || 50,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        message: "Too many login attempts. Please try again after 15 minutes."
    }
});

app.use("/auth/login", loginLimiter);

// JWT Authentication + Role-Based Authorization for EVERY request
app.use(checkAccess);

// Proxy helper: forwards the request and adds trusted headers

const proxyTo = (target, pathFilter) =>
    createProxyMiddleware({
        target,
        changeOrigin: true,
        pathFilter,
        proxyTimeout: 10000,
        // New connection for every request (no keep-alive). The Kubernetes
        // Service picks a pod per connection, so this spreads requests across
        // all replicas instead of sticking to one pod.
        agent: false,
        on: {
            proxyReq: (proxyReq, req) => {

                // Secret that proves the request came through the gateway
                proxyReq.setHeader("x-gateway-key", process.env.GATEWAY_SECRET);

                // Logged-in user's identity (taken from the verified JWT)
                if (req.user) {
                    proxyReq.setHeader("x-user-id", req.user.id);
                    proxyReq.setHeader("x-user-email", req.user.email);
                    proxyReq.setHeader("x-user-role", req.user.role);
                }
            },
            error: (err, req, res) => {
                console.error(`[GATEWAY] ${pathFilter} service error:`, err.code || err.message);

                if (res.headersSent || typeof res.status !== "function") {
                    return res.end?.();
                }

                res.status(503).json({
                    message: `Service for ${pathFilter} is unavailable. Please try again later.`
                });
            }
        }
    });

// Registration Service
app.use(proxyTo(process.env.REGISTRATION_SERVICE, "/register"));

// Login Service
app.use(proxyTo(process.env.LOGIN_SERVICE, "/auth"));

// Course Service (load balanced: Nginx on EC2 / Kubernetes Service on Minikube)
app.use(proxyTo(process.env.COURSE_SERVICE, "/course"));

// Lesson Service (load balanced: Nginx on EC2 / Kubernetes Service on Minikube)
app.use(proxyTo(process.env.LESSON_SERVICE, "/lesson"));

// Start Gateway

const server = app.listen(PORT, () => {
    console.log(`API Gateway running on port ${PORT}`);
    console.log(`  Registration -> ${process.env.REGISTRATION_SERVICE}`);
    console.log(`  Login        -> ${process.env.LOGIN_SERVICE}`);
    console.log(`  Course       -> ${process.env.COURSE_SERVICE}`);
    console.log(`  Lesson       -> ${process.env.LESSON_SERVICE}`);
});

// Graceful shutdown (docker stop)
process.on("SIGTERM", () => {
    console.log("SIGTERM received. Closing API Gateway...");
    server.close(() => process.exit(0));
});
