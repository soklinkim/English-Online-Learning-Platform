const express = require("express");

const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");

const router = express.Router();

// =====================================================================
// INTERNAL APIs - called ONLY by the Lesson Service.
// The API Gateway does NOT forward /internal/... so clients
// (Postman) can never reach these routes.
// =====================================================================

// GET /internal/courses/:id  -> does the course exist?
router.get("/courses/:id", async (req, res) => {

    const course = await Course.findById(req.params.id)
        .select("title isPublished");

    if (!course) {
        return res.status(404).json({ exists: false });
    }

    res.json({
        exists: true,
        course
    });
});

// GET /internal/enrollments/check?studentId=..&courseId=..
router.get("/enrollments/check", async (req, res) => {

    const { studentId, courseId } = req.query;

    const enrollment = await Enrollment.findOne({
        studentId,
        courseId,
        status: { $in: ["active", "completed"] }
    });

    res.json({
        enrolled: Boolean(enrollment),
        status: enrollment ? enrollment.status : null
    });
});

// PUT /internal/enrollments/complete   body: { studentId, courseId }
// Lesson Service calls this when a student finishes ALL lessons
router.put("/enrollments/complete", async (req, res) => {

    const { studentId, courseId } = req.body || {};

    const enrollment = await Enrollment.findOneAndUpdate(
        { studentId, courseId, status: "active" },
        { status: "completed", completedAt: new Date() },
        { returnDocument: "after" }
    );

    res.json({
        updated: Boolean(enrollment)
    });
});

module.exports = router;
