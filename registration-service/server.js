require("dotenv").config({ quiet: true });

const express = require("express");
const mongoose = require("mongoose");
const connectDB = require("./config/dbConnect");

const gatewayOnly = require("./middleware/gatewayOnly");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const { requestLogger } = require("./utils/fileLogger");
const registerRoutes = require("./routes/registerRoutes");

const app = express();
const PORT = process.env.PORT || 3001;

app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));

// Request log -> console + shared Kubernetes volume (when LOG_DIR is set)
app.use(requestLogger);

// Health check (used by Docker HEALTHCHECK)
app.get("/health", (req, res) => {
    const dbUp = mongoose.connection.readyState === 1;
    res.status(dbUp ? 200 : 503).json({
        service: "registration-service",
        status: dbUp ? "UP" : "DOWN",
        database: dbUp ? "connected" : "disconnected"
    });
});

// Only accept requests that came through the API Gateway
app.use(gatewayOnly);

app.use("/register", registerRoutes);

app.use(notFound);
app.use(errorHandler);

connectDB().then(() => {
    const server = app.listen(PORT, () => {
        console.log(`Registration Service running on port ${PORT}`);
    });

    process.on("SIGTERM", () => {
        console.log("SIGTERM received. Closing Registration Service...");
        server.close(async () => {
            await mongoose.connection.close();
            process.exit(0);
        });
    });
});
