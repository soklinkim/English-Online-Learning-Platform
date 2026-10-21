const mongoose = require("mongoose");

// The connection string comes from the .env file (never hard-code it)
const uri = process.env.MONGO_URI;

const clientOptions = {
    serverApi: {
        version: "1",
        strict: true,
        deprecationErrors: true
    }
};

async function connectDB() {
    if (!uri) {
        console.error("MONGO_URI is missing in the .env file");
        process.exit(1);
    }

    try {
        await mongoose.connect(uri, clientOptions);

        await mongoose.connection.db.admin().command({
            ping: 1
        });

        console.log(
            `Pinged your deployment. You successfully connected to MongoDB! (database: ${mongoose.connection.name})`
        );

    } catch (error) {
        console.error("MongoDB connection error:", error.message);
        process.exit(1);
    }
}

module.exports = connectDB;
