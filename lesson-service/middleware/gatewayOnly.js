// Blocks any request that did not come through the API Gateway.
// The gateway adds the secret header "x-gateway-key" to every request.
// (Internal service-to-service calls also send this header.)

const gatewayOnly = (req, res, next) => {

    if (req.path === "/health") {
        return next();
    }

    if (req.headers["x-gateway-key"] !== process.env.GATEWAY_SECRET) {
        return res.status(403).json({
            message: "Direct access is not allowed. Please use the API Gateway."
        });
    }

    next();
};

module.exports = gatewayOnly;
