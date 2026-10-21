const mongoose = require("mongoose");

// Collection: enrollments   (database: elp_course)

const enrollmentSchema = new mongoose.Schema(
    {
        studentId: {
            type: mongoose.Schema.Types.ObjectId,   // user id from elp_auth.users
            required: true
        },

        studentEmail: {
            type: String,
            required: true,
            lowercase: true
        },

        courseId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Course",
            required: true
        },

        status: {
            type: String,
            enum: ["active", "completed", "cancelled"],
            default: "active"
        },

        completedAt: {
            type: Date
        }
    },
    {
        timestamps: true   // createdAt = enrollment date
    }
);

// A student can enroll in the same course only once
enrollmentSchema.index({ studentId: 1, courseId: 1 }, { unique: true });

module.exports = mongoose.model("Enrollment", enrollmentSchema);
