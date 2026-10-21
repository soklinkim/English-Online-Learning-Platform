const jwt = require("jsonwebtoken");
const { findRule } = require("../config/accessRules");

// Clients must never be able to fake their identity by sending
// these headers themselves. Only the gateway is allowed to set them.
const IDENTITY_HEADERS = [
    "x-user-id",
    "x-user-email",
    "x-user-role",
    "x-gateway-key"
];

const stripIdentityHeaders = (req, res, next) => {
    IDENTITY_HEADERS.forEach((header) => delete req.headers[header]);
    next();
};

// 1. AUTHENTICATION - is the JWT present and valid?
const authenticateToken = (req, res, next) => {

    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({
            message: "Access denied. No token provided."
        });
    }

    const parts = authHeader.split(" ");

    if (parts.length !== 2 || parts[0] !== "Bearer") {
        return res.status(401).json({
            message: "Invalid authorization format. Use: Bearer <token>"
        });
    }

    const token = parts[1];

    try {

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        req.user = decoded;

        next();

    } catch (error) {

        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                message: "Token has expired. Please login again."
            });
        }

        return res.status(401).json({
            message: "Invalid token"
        });
    }
};

// 2. AUTHORIZATION - is this role allowed to call this API?
const authorizeRole = (allowedRoles) => {

    return (req, res, next) => {

        if (!req.user) {
            return res.status(401).json({
                message: "Authentication required"
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: `Access forbidden. This API is only for role: ${allowedRoles.join(", ")}`,
                yourRole: req.user.role
            });
        }

        next();
    };
};

// 3. Combine both using the RBAC table (config/accessRules.js)
const checkAccess = (req, res, next) => {

    const rule = findRule(req.method, req.path);

    if (!rule) {
        return res.status(404).json({
            message: `Route not found on API Gateway: ${req.method} ${req.path}`
        });
    }

    if (rule.public) {
        return next();
    }

    authenticateToken(req, res, () => {
        authorizeRole(rule.roles)(req, res, next);
    });
};

module.exports = {
    stripIdentityHeaders,
    authenticateToken,
    authorizeRole,
    checkAccess
};
