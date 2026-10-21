const express = require("express");

const Course = require("../models/Course");
const Enrollment = require("../models/Enrollment");
const { deleteLessonsOfCourse } = require("../services/lessonClient");

const router = express.Router();

// The API Gateway already checked the JWT and the role.
// It sends the user identity in these headers:
const getUser = (req) => ({
    id: req.headers["x-user-id"],
    email: req.headers["x-user-email"],
    role: req.headers["x-user-role"]
});

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Fields an admin is allowed to set / change
const COURSE_FIELDS = [
    "title",
    "description",
    "level",
    "category",
    "instructor",
    "durationWeeks",
    "isPublished"
];

const pick = (body = {}) =>
    Object.fromEntries(
        Object.entries(body).filter(([key]) => COURSE_FIELDS.includes(key))
    );

// =====================================================================
//                              ADMIN APIs
// =====================================================================

// POST /course/addcourse
router.post("/addcourse", async (req, res) => {

    const data = pick(req.body);

    const course = await Course.create({
        ...data,
        createdBy: getUser(req).id
    });

    res.status(201).json({
        message: "Course created successfully",
        course
    });
});

// PUT /course/updatecourse/:id
router.put("/updatecourse/:id", async (req, res) => {

    const updates = pick(req.body);

    if (Object.keys(updates).length === 0) {
        return res.status(400).json({
            message: `Nothing to update. Allowed fields: ${COURSE_FIELDS.join(", ")}`
        });
    }

    const course = await Course.findByIdAndUpdate(
        req.params.id,
        updates,
        { returnDocument: "after", runValidators: true }
    );

    if (!course) {
        return res.status(404).json({
            message: "Course not found"
        });
    }

    res.json({
        message: "Course updated successfully",
        course
    });
});

// DELETE /course/deletecourse/:id
router.delete("/deletecourse/:id", async (req, res) => {

    const course = await Course.findByIdAndDelete(req.params.id);

    if (!course) {
        return res.status(404).json({
            message: "Course not found"
        });
    }

    // Clean up related data
    const enrollmentResult = await Enrollment.deleteMany({ courseId: course._id });
    const lessonResult = await deleteLessonsOfCourse(course._id);

    res.json({
        message: "Course deleted successfully",
        deletedCourse: course.title,
        deletedEnrollments: enrollmentResult.deletedCount,
        deletedLessons: lessonResult.deletedLessons
    });
});

// GET /course/enrollments            -> all enrollments
// GET /course/enrollments?courseId=  -> students of one course
router.get("/enrollments", async (req, res) => {

    const filter = {};

    if (req.query.courseId) {
        filter.courseId = req.query.courseId;
    }

    if (req.query.status) {
        filter.status = req.query.status;
    }

    const enrollments = await Enrollment.find(filter)
        .populate("courseId", "title level category")
        .sort({ createdAt: -1 });

    res.json({
        count: enrollments.length,
        enrollments
    });
});

// =====================================================================
//                        ADMIN + STUDENT APIs
// =====================================================================

// GET /course/viewallcourse
// Optional filters: ?level=Beginner&category=Speaking
router.get("/viewallcourse", async (req, res) => {

    const filter = {};

    if (req.query.level) filter.level = req.query.level;
    if (req.query.category) filter.category = req.query.category;

    // Students only see published courses
    if (getUser(req).role !== "admin") {
        filter.isPublished = true;
    }

    const courses = await Course.find(filter).sort({ createdAt: -1 });

    res.json({
        count: courses.length,
        courses
    });
});

// GET /course/searchcourse?keyword=ielts
router.get("/searchcourse", async (req, res) => {

    const { keyword } = req.query;

    if (!keyword) {
        return res.status(400).json({
            message: "Please provide a keyword. Example: /course/searchcourse?keyword=grammar"
        });
    }

    const regex = new RegExp(escapeRegex(keyword), "i");

    const filter = {
        $or: [
            { title: regex },
            { description: regex },
            { category: regex },
            { instructor: regex }
        ]
    };

    if (getUser(req).role !== "admin") {
        filter.isPublished = true;
    }

    const courses = await Course.find(filter);

    if (courses.length === 0) {
        return res.status(404).json({
            message: `No course found for keyword: ${keyword}`
        });
    }

    res.json({
        count: courses.length,
        courses
    });
});

// GET /course/viewcourse/:id
router.get("/viewcourse/:id", async (req, res) => {

    const course = await Course.findById(req.params.id);

    if (!course || (!course.isPublished && getUser(req).role !== "admin")) {
        return res.status(404).json({
            message: "Course not found"
        });
    }

    const totalStudents = await Enrollment.countDocuments({
        courseId: course._id,
        status: { $ne: "cancelled" }
    });

    res.json({
        course,
        totalStudents
    });
});

// =====================================================================
//                             STUDENT APIs
// =====================================================================

// POST /course/enroll/:courseId
router.post("/enroll/:courseId", async (req, res) => {

    const student = getUser(req);

    const course = await Course.findById(req.params.courseId);

    if (!course || !course.isPublished) {
        return res.status(404).json({
            message: "Course not found"
        });
    }

    let enrollment = await Enrollment.findOne({
        studentId: student.id,
        courseId: course._id
    });

    if (enrollment && enrollment.status !== "cancelled") {
        return res.status(409).json({
            message: "You are already enrolled in this course",
            status: enrollment.status
        });
    }

    if (enrollment) {
        // Re-enroll after cancelling
        enrollment.status = "active";
        await enrollment.save();
    } else {
        enrollment = await Enrollment.create({
            studentId: student.id,
            studentEmail: student.email,
            courseId: course._id
        });
    }

    res.status(201).json({
        message: `Enrolled in "${course.title}" successfully`,
        enrollment
    });
});

// GET /course/mycourses
router.get("/mycourses", async (req, res) => {

    const enrollments = await Enrollment.find({
        studentId: getUser(req).id,
        status: { $ne: "cancelled" }
    })
        .populate("courseId", "title level category instructor durationWeeks")
        .sort({ createdAt: -1 });

    res.json({
        count: enrollments.length,
        myCourses: enrollments
    });
});

// DELETE /course/unenroll/:courseId   (soft delete -> status "cancelled")
router.delete("/unenroll/:courseId", async (req, res) => {

    const enrollment = await Enrollment.findOneAndUpdate(
        {
            studentId: getUser(req).id,
            courseId: req.params.courseId,
            status: "active"
        },
        { status: "cancelled" },
        { returnDocument: "after" }
    );

    if (!enrollment) {
        return res.status(404).json({
            message: "You do not have an active enrollment in this course"
        });
    }

    res.json({
        message: "Unenrolled successfully",
        enrollment
    });
});

module.exports = router;
