// 404 for unknown routes
const notFound = (req, res) => {
    res.status(404).json({
        message: `Route not found: ${req.method} ${req.originalUrl}`
    });
};

// One place to turn errors into clean JSON responses
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {

    // Invalid JSON body sent from Postman
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ message: "Invalid JSON body" });
    }

    // Mongoose schema validation failed
    if (err.name === "ValidationError") {
        return res.status(400).json({
            message: "Validation failed",
            errors: Object.values(err.errors).map((e) => e.message)
        });
    }

    // Wrong MongoDB ObjectId format
    if (err.name === "CastError") {
        return res.status(400).json({
            message: `Invalid ${err.path}: ${err.value}`
        });
    }

    // Unique index violation
    if (err.code === 11000) {
        return res.status(409).json({
            message: "Duplicate record",
            fields: err.keyValue
        });
    }

    // Errors we created on purpose, e.g. 503 "Course Service is unavailable"
    if (err.status && err.status < 600) {
        return res.status(err.status).json({ message: err.message });
    }

    console.error(err);

    res.status(500).json({
        message: "Server error"
    });
};

module.exports = {
    notFound,
    errorHandler
};
