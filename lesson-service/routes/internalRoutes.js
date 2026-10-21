const express = require("express");

const Lesson = require("../models/Lesson");
const Progress = require("../models/Progress");

const router = express.Router();

// =====================================================================
// INTERNAL API - called ONLY by the Course Service when an admin
// deletes a course. Not reachable through the API Gateway.
// =====================================================================

// DELETE /internal/lessons/bycourse/:courseId
router.delete("/lessons/bycourse/:courseId", async (req, res) => {

    const { courseId } = req.params;

    const lessonResult = await Lesson.deleteMany({ courseId });
    const progressResult = await Progress.deleteMany({ courseId });

    res.json({
        deletedLessons: lessonResult.deletedCount,
        deletedProgressRecords: progressResult.deletedCount
    });
});

module.exports = router;
