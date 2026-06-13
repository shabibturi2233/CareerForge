const bcrypt = require("bcrypt");
const User = require("../models/User");

// REGISTER USER
exports.registerUser = async (req, res) => {
    try {
        const { name, email, password } = req.body;
        const trimmedName = (name || "").trim();
        const trimmedEmail = (email || "").trim().toLowerCase();

        if (!trimmedName || !trimmedEmail || !password || password.length < 6) {
            return res.render("auth/register", {
                error: "Please enter a name, valid email, and a password with at least 6 characters.",
                old: { name: trimmedName, email: trimmedEmail }
            });
        }

        const existingUser = await User.findOne({ email: trimmedEmail });

        if (existingUser) {
            return res.render("auth/register", {
                error: "An account with this email already exists.",
                old: { name: trimmedName, email: trimmedEmail }
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = new User({
            name: trimmedName,
            email: trimmedEmail,
            password: hashedPassword,
            role: "student"
        });

        await user.save();

        res.redirect("/login");

    } catch (error) {
        console.log(error);
        res.render("auth/register", {
            error: "Registration failed. Please try again.",
            old: req.body
        });
    }
};

// LOGIN USER
exports.loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;
        const trimmedEmail = (email || "").trim().toLowerCase();

        if (!trimmedEmail || !password) {
            return res.render("auth/login", {
                error: "Please enter your email and password.",
                old: { email: trimmedEmail }
            });
        }

        const user = await User.findOne({ email: trimmedEmail });

        if (!user) {
            return res.render("auth/login", {
                error: "Invalid email or password.",
                old: { email: trimmedEmail }
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.render("auth/login", {
                error: "Invalid email or password.",
                old: { email: trimmedEmail }
            });
        }

        req.session.user = {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role === "admin" ? "admin" : "student",
            profileImage: user.profileImage
        };

        res.redirect("/dashboard");

    } catch (error) {
        console.log(error);
        res.render("auth/login", {
            error: "Login failed. Please try again.",
            old: req.body
        });
    }
};