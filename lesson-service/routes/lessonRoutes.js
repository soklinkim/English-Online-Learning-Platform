const express = require("express");
const mongoose = require("mongoose");

const Lesson = require("../models/Lesson");
const Progress = require("../models/Progress");
const {
    getCourse,
    isEnrolled,
    markCourseCompleted
} = require("../services/courseClient");

const router = express.Router();

// The API Gateway already checked the JWT and the role.
const getUser = (req) => ({
    id: req.headers["x-user-id"],
    email: req.headers["x-user-email"],
    role: req.headers["x-user-role"]
});

const LESSON_FIELDS = ["title", "content", "videoUrl", "lessonOrder", "durationMinutes"];

const pick = (body = {}) =>
    Object.fromEntries(
        Object.entries(body).filter(([key]) => LESSON_FIELDS.includes(key))
    );

const badId = (res, name) =>
    res.status(400).json({ message: `Invalid ${name}` });

// Students must be enrolled before they can open lessons
const studentMustBeEnrolled = async (req, res, courseId) => {
    const user = getUser(req);

    if (user.role === "admin") return true;

    const enrolled = await isEnrolled(user.id, courseId);

    if (!enrolled) {
        res.status(403).json({
            message: "You must enroll in this course before accessing its lessons"
        });
        return false;
    }
    return true;
};

// Progress summary for one student in one course
const buildProgress = async (studentId, courseId) => {
    const totalLessons = await Lesson.countDocuments({ courseId });
    const completed = await Progress.find({ studentId, courseId })
        .populate("lessonId", "title lessonOrder")
        .sort({ completedAt: 1 });

    const completedLessons = completed.length;
    const percentage = totalLessons === 0
        ? 0
        : Math.round((completedLessons / totalLessons) * 100);

    return {
        courseId,
        totalLessons,
        completedLessons,
        percentage: `${percentage}%`,
        isCourseCompleted: totalLessons > 0 && completedLessons >= totalLessons,
        lessons: completed.map((p) => ({
            lessonId: p.lessonId?._id,
            title: p.lessonId?.title,
            lessonOrder: p.lessonId?.lessonOrder,
            quizScore: p.quizScore,
            completedAt: p.completedAt
        }))
    };
};

// =====================================================================
//                              ADMIN APIs
// =====================================================================

// POST /lesson/addlesson
router.post("/addlesson", async (req, res) => {

    const { courseId } = req.body || {};

    if (!courseId || !mongoose.isValidObjectId(courseId)) {
        return res.status(400).json({
            message: "A valid courseId is required"
        });
    }

    // Ask Course Service if the course exists
    const course = await getCourse(courseId);

    if (!course) {
        return res.status(404).json({
            message: "Course not found. Create the course first."
        });
    }

    const lesson = await Lesson.create({
        ...pick(req.body),
        courseId,
        createdBy: getUser(req).id
    });

    res.status(201).json({
        message: `Lesson added to course "${course.title}" successfully`,
        lesson
    });
});

// PUT /lesson/updatelesson/:id
router.put("/updatelesson/:id", async (req, res) => {

    const updates = pick(req.body);

    if (Object.keys(updates).length === 0) {
        return res.status(400).json({
            message: `Nothing to update. Allowed fields: ${LESSON_FIELDS.join(", ")}`
        });
    }

    const lesson = await Lesson.findByIdAndUpdate(
        req.params.id,
        updates,
        { returnDocument: "after", runValidators: true }
    );

    if (!lesson) {
        return res.status(404).json({
            message: "Lesson not found"
        });
    }

    res.json({
        message: "Lesson updated successfully",
        lesson
    });
});

// DELETE /lesson/deletelesson/:id
router.delete("/deletelesson/:id", async (req, res) => {

    const lesson = await Lesson.findByIdAndDelete(req.params.id);

    if (!lesson) {
        return res.status(404).json({
            message: "Lesson not found"
        });
    }

    const progressResult = await Progress.deleteMany({ lessonId: lesson._id });

    res.json({
        message: "Lesson deleted successfully",
        deletedLesson: lesson.title,
        deletedProgressRecords: progressResult.deletedCount
    });
});

// GET /lesson/progressreport/:courseId  -> progress of every student
router.get("/progressreport/:courseId", async (req, res) => {

    const { courseId } = req.params;

    if (!mongoose.isValidObjectId(courseId)) return badId(res, "courseId");

    const totalLessons = await Lesson.countDocuments({ courseId });

    const report = await Progress.aggregate([
        { $match: { courseId: new mongoose.Types.ObjectId(courseId) } },
        {
            $group: {
                _id: "$studentId",
                studentEmail: { $first: "$studentEmail" },
                completedLessons: { $sum: 1 },
                averageQuizScore: { $avg: "$quizScore" },
                lastActivity: { $max: "$completedAt" }
            }
        },
        { $sort: { completedLessons: -1 } }
    ]);

    res.json({
        courseId,
        totalLessons,
        studentCount: report.length,
        students: report.map((r) => ({
            studentId: r._id,
            studentEmail: r.studentEmail,
            completedLessons: r.completedLessons,
            percentage: totalLessons
                ? `${Math.round((r.completedLessons / totalLessons) * 100)}%`
                : "0%",
            averageQuizScore: r.averageQuizScore !== null
                ? Math.round(r.averageQuizScore)
                : null,
            lastActivity: r.lastActivity
        }))
    });
});

// =====================================================================
//                        ADMIN + STUDENT APIs
// =====================================================================

// GET /lesson/viewlessons/:courseId   -> all lessons of a course
router.get("/viewlessons/:courseId", async (req, res) => {

    const { courseId } = req.params;

    if (!mongoose.isValidObjectId(courseId)) return badId(res, "courseId");

    if (!(await studentMustBeEnrolled(req, res, courseId))) return;

    const lessons = await Lesson.find({ courseId })
        .select("-content")
        .sort({ lessonOrder: 1 })
        .lean();

    // For students, show which lessons are already completed
    const user = getUser(req);
    if (user.role === "student") {
        const done = await Progress.find({ studentId: user.id, courseId }).select("lessonId");
        const doneIds = new Set(done.map((p) => p.lessonId.toString()));
        lessons.forEach((l) => { l.completed = doneIds.has(l._id.toString()); });
    }

    res.json({
        courseId,
        count: lessons.length,
        lessons
    });
});

// GET /lesson/viewlesson/:id   -> one lesson with full content
router.get("/viewlesson/:id", async (req, res) => {

    const lesson = await Lesson.findById(req.params.id);

    if (!lesson) {
        return res.status(404).json({
            message: "Lesson not found"
        });
    }

    if (!(await studentMustBeEnrolled(req, res, lesson.courseId))) return;

    res.json({
        lesson
    });
});

// =====================================================================
//                             STUDENT APIs
// =====================================================================

// POST /lesson/completelesson/:id     body (optional): { quizScore: 85 }
router.post("/completelesson/:id", async (req, res) => {

    const student = getUser(req);

    const lesson = await Lesson.findById(req.params.id);

    if (!lesson) {
        return res.status(404).json({
            message: "Lesson not found"
        });
    }

    if (!(await studentMustBeEnrolled(req, res, lesson.courseId))) return;

    const already = await Progress.findOne({
        studentId: student.id,
        lessonId: lesson._id
    });

    if (already) {
        return res.status(409).json({
            message: "You already completed this lesson",
            completedAt: already.completedAt
        });
    }

    await Progress.create({
        studentId: student.id,
        studentEmail: student.email,
        courseId: lesson.courseId,
        lessonId: lesson._id,
        quizScore: req.body?.quizScore
    });

    const progress = await buildProgress(student.id, lesson.courseId);

    // Finished every lesson? Tell the Course Service.
    if (progress.isCourseCompleted) {
        await markCourseCompleted(student.id, lesson.courseId);
    }

    res.status(201).json({
        message: progress.isCourseCompleted
            ? `Lesson "${lesson.title}" completed. Congratulations, you finished the course!`
            : `Lesson "${lesson.title}" completed`,
        progress
    });
});

// GET /lesson/myprogress/:courseId
router.get("/myprogress/:courseId", async (req, res) => {

    const { courseId } = req.params;

    if (!mongoose.isValidObjectId(courseId)) return badId(res, "courseId");

    if (!(await studentMustBeEnrolled(req, res, courseId))) return;

    const progress = await buildProgress(getUser(req).id, courseId);

    res.json({
        progress
    });
});

module.exports = router;
