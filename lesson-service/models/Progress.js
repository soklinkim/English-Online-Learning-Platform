const mongoose = require("mongoose");

// Collection: progresses   (database: elp_lesson)
// One document = one lesson completed by one student

const progressSchema = new mongoose.Schema(
    {
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },

        studentEmail: {
            type: String,
            required: true,
            lowercase: true
        },

        courseId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },

        lessonId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Lesson",
            required: true
        },

        quizScore: {
            type: Number,
            min: [0, "quizScore must be between 0 and 100"],
            max: [100, "quizScore must be between 0 and 100"]
        },

        completedAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

// A student can complete the same lesson only once
progressSchema.index({ studentId: 1, lessonId: 1 }, { unique: true });
progressSchema.index({ courseId: 1, studentId: 1 });

module.exports = mongoose.model("Progress", progressSchema);
