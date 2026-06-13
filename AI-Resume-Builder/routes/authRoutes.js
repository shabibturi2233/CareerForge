const express = require("express");
const router = express.Router();
const rateLimit = require("express-rate-limit");
const authController = require("../controllers/authController");

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: "Too many attempts, please try again after 15 minutes.",
    standardHeaders: true,
    legacyHeaders: false
});

router.get("/register", (req, res) => {
    res.render("auth/register", { error: null, old: {} });
});

router.get("/login", (req, res) => {
    res.render("auth/login", { error: null, old: {} });
});

router.post("/register", authLimiter, authController.registerUser);
router.post("/login", authLimiter, authController.loginUser);

module.exports = router;