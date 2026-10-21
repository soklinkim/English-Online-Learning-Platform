const express = require("express");
const bcrypt = require("bcryptjs");

const User = require("../models/User");

const router = express.Router();

// NOTE: Express 5 automatically sends errors from async routes to
// middleware/errorHandler.js, so no try/catch is needed here.

// =====================================================
// POST /register/userregister      (PUBLIC)
// Register a new student (or an admin with adminKey)
// =====================================================
router.post("/userregister", async (req, res) => {

    const {
        name,
        email,
        password,
        phone,
        englishLevel,
        role = "student",
        adminKey
    } = req.body || {};

    if (!name || !email || !password || !phone) {
        return res.status(400).json({
            message: "Name, email, password and phone are required"
        });
    }

    if (password.length < 6) {
        return res.status(400).json({
            message: "Password must be at least 6 characters"
        });
    }

    if (!["student", "admin"].includes(role)) {
        return res.status(400).json({
            message: "Role must be 'student' or 'admin'"
        });
    }

    // Nobody can become admin without the secret admin key
    if (role === "admin" && adminKey !== process.env.ADMIN_REGISTER_KEY) {
        return res.status(403).json({
            message: "Invalid admin registration key"
        });
    }

    const existingUser = await User.findOne({
        email: email.toLowerCase()
    });

    if (existingUser) {
        return res.status(409).json({
            message: "Email is already registered"
        });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await User.create({
        name,
        email,
        password: hashedPassword,
        role,
        phone,
        englishLevel
    });

    res.status(201).json({
        message: `${role === "admin" ? "Admin" : "Student"} registered successfully`,
        user: {
            id: newUser._id,
            name: newUser.name,
            email: newUser.email,
            role: newUser.role,
            phone: newUser.phone,
            englishLevel: newUser.englishLevel,
            createdAt: newUser.createdAt
        }
    });
});

// =====================================================
// GET /register/viewallstudents     (ADMIN)
// Optional filter: ?englishLevel=Beginner
// =====================================================
router.get("/viewallstudents", async (req, res) => {

    const filter = { role: "student" };

    if (req.query.englishLevel) {
        filter.englishLevel = req.query.englishLevel;
    }

    const students = await User.find(filter)
        .select("-password")
        .sort({ createdAt: -1 });

    res.json({
        count: students.length,
        students
    });
});

// =====================================================
// DELETE /register/deletestudent?email=...   (ADMIN)
// =====================================================
router.delete("/deletestudent", async (req, res) => {

    const { email } = req.query;

    if (!email) {
        return res.status(400).json({
            message: "Email is required. Example: /register/deletestudent?email=student@gmail.com"
        });
    }

    const deletedStudent = await User.findOneAndDelete({
        email: email.toLowerCase(),
        role: "student"
    });

    if (!deletedStudent) {
        return res.status(404).json({
            message: "Student not found"
        });
    }

    res.json({
        message: "Student deleted successfully",
        email: deletedStudent.email
    });
});

module.exports = router;
