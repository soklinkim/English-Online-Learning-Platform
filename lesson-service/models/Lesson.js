const mongoose = require("mongoose");

// Collection: lessons   (database: elp_lesson)

const lessonSchema = new mongoose.Schema(
    {
        courseId: {
            type: mongoose.Schema.Types.ObjectId,   // course id from elp_course.courses
            required: [true, "courseId is required"]
        },

        title: {
            type: String,
            required: [true, "Title is required"],
            trim: true,
            maxlength: 150
        },

        content: {
            type: String,
            required: [true, "Content is required"]
        },

        videoUrl: {
            type: String,
            trim: true
        },

        lessonOrder: {
            type: Number,
            required: [true, "lessonOrder is required"],
            min: [1, "lessonOrder must be 1 or more"]
        },

        durationMinutes: {
            type: Number,
            min: 1,
            default: 30
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,   // admin user id
            required: true
        }
    },
    {
        timestamps: true
    }
);

// Two lessons in the same course cannot have the same order number
lessonSchema.index({ courseId: 1, lessonOrder: 1 }, { unique: true });

module.exports = mongoose.model("Lesson", lessonSchema);
