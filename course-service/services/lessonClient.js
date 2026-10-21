const axios = require("axios");

// Service-to-service call: Course Service -> Lesson Service
// Used when an admin deletes a course, so its lessons and
// student progress are deleted too.

const lessonApi = axios.create({
    baseURL: process.env.LESSON_SERVICE_URL,
    timeout: 5000,
    headers: {
        "x-gateway-key": process.env.GATEWAY_SECRET
    }
});

const deleteLessonsOfCourse = async (courseId) => {
    try {
        const response = await lessonApi.delete(`/internal/lessons/bycourse/${courseId}`);
        return response.data;
    } catch (error) {
        console.error("Lesson Service call failed:", error.message);
        return { deletedLessons: "unknown (lesson service unavailable)" };
    }
};

module.exports = {
    deleteLessonsOfCourse
};
