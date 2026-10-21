const os = require("os");

// LOAD BALANCING PROOF
// Adds the name of the server that handled the request to every
// response, so in Postman you can see requests alternate between
// instance 1 (EC2-2) and instance 2 (EC2-3).

const instanceName = process.env.INSTANCE_NAME || os.hostname();

const instanceTag = (req, res, next) => {

    res.setHeader("X-Served-By", instanceName);

    const originalJson = res.json.bind(res);

    res.json = (body) => {
        if (body && typeof body === "object" && !Array.isArray(body)) {
            body = { servedBy: instanceName, ...body };
        }
        return originalJson(body);
    };

    next();
};

module.exports = instanceTag;
