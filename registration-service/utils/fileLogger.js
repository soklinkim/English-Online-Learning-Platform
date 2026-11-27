const fs = require("fs");
const os = require("os");
const path = require("path");

// =====================================================================
// FILE LOGGER  (Kubernetes Volume)
// ---------------------------------------------------------------------
// Every request is written as one line to:
//   1. the console                       -> kubectl logs <pod>
//   2. $LOG_DIR/<pod-name>.log           -> one file per pod
//   3. $LOG_DIR/all-services.log         -> ONE file shared by ALL pods
//
// In Kubernetes, LOG_DIR points to a mounted PersistentVolumeClaim, so
// every container writes into the same volume and the log-viewer pod
// (nginx) can read all of them.
//
// When LOG_DIR is not set (npm run dev / docker compose) only the
// console is used, so nothing changes outside Kubernetes.
// =====================================================================

const INSTANCE = process.env.INSTANCE_NAME || os.hostname();
const LOG_DIR = process.env.LOG_DIR;

let streams = [];

if (LOG_DIR) {
    try {
        fs.mkdirSync(LOG_DIR, { recursive: true });

        streams = [
            path.join(LOG_DIR, `${INSTANCE}.log`),
            path.join(LOG_DIR, "all-services.log")
        ].map((file) => {
            const stream = fs.createWriteStream(file, { flags: "a" });
            stream.on("error", (err) => {
                console.error(`[LOGGER] cannot write ${file}: ${err.message}`);
            });
            return stream;
        });

        console.log(`[LOGGER] writing request logs to ${LOG_DIR}`);
    } catch (err) {
        console.error(`[LOGGER] log folder ${LOG_DIR} is not usable: ${err.message}`);
        streams = [];
    }
}

const writeLine = (message) => {
    const line = `${new Date().toISOString()} [${INSTANCE}] ${message}\n`;

    process.stdout.write(line);
    streams.forEach((stream) => {
        if (!stream.destroyed) stream.write(line);
    });
};

// Express middleware: method, URL, status code and response time.
// Health checks are skipped (Kubernetes probes call them every few seconds).
const requestLogger = (req, res, next) => {
    if (req.path === "/health") {
        return next();
    }

    const start = Date.now();

    res.on("finish", () => {
        writeLine(
            `${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - start}ms)`
        );
    });

    next();
};

module.exports = {
    writeLine,
    requestLogger
};
