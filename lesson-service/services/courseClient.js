const axios = require("axios");

// Service-to-service calls: Lesson Service -> Course Service
// (same idea as Order Service -> Payment Service in Class Activity 1)

const courseApi = axios.create({
    baseURL: process.env.COURSE_SERVICE_URL,
    timeout: 5000,
    headers: {
        "x-gateway-key": process.env.GATEWAY_SECRET
    }
});

// Throws a 503 error that errorHandler turns into JSON
const serviceUnavailable = (error) => {
    console.error("Course Service call failed:", error.message);
    const err = new Error("Course Service is unavailable");
    err.status = 503;
    return err;
};

// Does the course exist?
const getCourse = async (courseId) => {
    try {
        const response = await courseApi.get(`/internal/courses/${courseId}`);
        return response.data.course;
    } catch (error) {
        if (error.response && [400, 404].includes(error.response.status)) {
            return null;
        }
        throw serviceUnavailable(error);
    }
};

// Is the student enrolled in the course?
const isEnrolled = async (studentId, courseId) => {
    try {
        const response = await courseApi.get("/internal/enrollments/check", {
            params: { studentId, courseId }
        });
        return response.data.enrolled;
    } catch (error) {
        if (error.response && error.response.status === 400) {
            return false;
        }
        throw serviceUnavailable(error);
    }
};

// Student finished all lessons -> mark enrollment "completed"
const markCourseCompleted = async (studentId, courseId) => {
    try {
        const response = await courseApi.put("/internal/enrollments/complete", {
            studentId,
            courseId
        });
        return response.data.updated;
    } catch (error) {
        console.error("Could not mark course completed:", error.message);
        return false;
    }
};

module.exports = {
    getCourse,
    isEnrolled,
    markCourseCompleted
};
