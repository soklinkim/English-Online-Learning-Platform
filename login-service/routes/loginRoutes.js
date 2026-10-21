const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/User");

const router = express.Router();

// =====================================================
// POST /auth/login       (PUBLIC)
// Body: { email, password, role }  -> returns JWT
// =====================================================
router.post("/login", async (req, res) => {

    const {
        email,
        password,
        role
    } = req.body || {};

    if (!email || !password || !role) {
        return res.status(400).json({
            message: "Email, password and role are required"
        });
    }

    // Find user
    const user = await User.findOne({
        email: email.toLowerCase()
    });

    // Compare password with hash
    const passwordMatch = user
        ? await bcrypt.compare(password, user.password)
        : false;

    // Same message for wrong email OR wrong password (do not reveal which)
    if (!user || !passwordMatch) {
        return res.status(401).json({
            message: "Invalid email or password"
        });
    }

    // Check role
    if (user.role !== role) {
        return res.status(403).json({
            message: "Invalid role for this account"
        });
    }

    // Generate JWT
    const token = jwt.sign(
        {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || "1h"
        }
    );

    user.lastLoginAt = new Date();
    await user.save();

    res.status(200).json({
        message: "Login successful",
        role: user.role,
        expiresIn: process.env.JWT_EXPIRES_IN || "1h",
        token
    });
});

// =====================================================
// GET /auth/myprofile      (ADMIN, STUDENT)
// The gateway sends the logged-in user id in "x-user-id"
// =====================================================
router.get("/myprofile", async (req, res) => {

    const userId = req.headers["x-user-id"];

    if (!userId) {
        return res.status(401).json({
            message: "User identity not provided"
        });
    }

    const user = await User.findById(userId)
        .select("-password");

    if (!user) {
        return res.status(404).json({
            message: "User not found"
        });
    }

    res.json({
        user
    });
});

// =====================================================
// PUT /auth/changepassword      (ADMIN, STUDENT)
// Body: { currentPassword, newPassword }
// =====================================================
router.put("/changepassword", async (req, res) => {

    const userId = req.headers["x-user-id"];

    const {
        currentPassword,
        newPassword
    } = req.body || {};

    if (!currentPassword || !newPassword) {
        return res.status(400).json({
            message: "currentPassword and newPassword are required"
        });
    }

    if (newPassword.length < 6) {
        return res.status(400).json({
            message: "New password must be at least 6 characters"
        });
    }

    const user = await User.findById(userId);

    if (!user) {
        return res.status(404).json({
            message: "User not found"
        });
    }

    const passwordMatch = await bcrypt.compare(currentPassword, user.password);

    if (!passwordMatch) {
        return res.status(401).json({
            message: "Current password is incorrect"
        });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({
        message: "Password changed successfully"
    });
});

module.exports = router;
