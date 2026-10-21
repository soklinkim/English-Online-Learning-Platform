const mongoose = require("mongoose");

// Collection: courses   (database: elp_course)

const courseSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, "Title is required"],
            trim: true,
            maxlength: 150
        },

        description: {
            type: String,
            required: [true, "Description is required"],
            trim: true,
            maxlength: 2000
        },

        level: {
            type: String,
            enum: {
                values: ["Beginner", "Intermediate", "Advanced"],
                message: "Level must be Beginner, Intermediate or Advanced"
            },
            required: [true, "Level is required"]
        },

        category: {
            type: String,
            enum: {
                values: [
                    "Grammar",
                    "Vocabulary",
                    "Speaking",
                    "Listening",
                    "Reading",
                    "Writing",
                    "IELTS",
                    "TOEFL",
                    "Business English"
                ],
                message: "Invalid category"
            },
            required: [true, "Category is required"]
        },

        instructor: {
            type: String,
            trim: true,
            default: "TBA"
        },

        durationWeeks: {
            type: Number,
            min: [1, "Duration must be at least 1 week"],
            default: 4
        },

        isPublished: {
            type: Boolean,
            default: true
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

courseSchema.index({ level: 1, category: 1 });

module.exports = mongoose.model("Course", courseSchema);
