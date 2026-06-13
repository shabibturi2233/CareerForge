const express = require("express");
const mongoose = require("mongoose");
const session = require("express-session");
const path = require("path");
const multer = require("multer");
require("dotenv").config();

const app = express();

const authRoutes = require("./routes/authRoutes");
const resumeRoutes = require("./routes/resumeRoutes");
const Resume = require("./models/Resume");
const User = require("./models/User");

const { isLoggedIn, isStudent, isAdmin } = require("./middleware/authMiddleware");

mongoose.connect(process.env.MONGO_URI)
.then(() => console.log("MongoDB Connected"))
.catch(err => console.log(err));

mongoose.connection.once("open", async () => {
    await removeJobCollections();
});

app.set("view engine", "ejs");

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict"
    }
}));

const ALLOWED_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(__dirname, "uploads")),
    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname || "").toLowerCase();
        cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const extension = path.extname(file.originalname || "").toLowerCase();
        if (!file.mimetype.startsWith("image/") || !ALLOWED_IMAGE_EXTENSIONS.includes(extension)) {
            return cb(new Error("Only .jpg, .jpeg, .png, and .webp images are allowed"));
        }
        cb(null, true);
    }
});

app.use("/", authRoutes);
app.use("/", resumeRoutes);

app.get("/", (req, res) => {
    res.render("index");
});

app.get("/dashboard", isLoggedIn, async (req, res, next) => {
    try {
        if (req.session.user.role === "admin") {
            return res.redirect("/admin/dashboard");
        }

        const [resumeCount, user] = await Promise.all([
            Resume.countDocuments({ userId: req.session.user.id }),
            User.findById(req.session.user.id).lean()
        ]);

        const profileFields = [
            user?.name,
            user?.email,
            user?.phone,
            user?.location,
            user?.headline,
            user?.bio,
            user?.profileImage,
            user?.skills?.length,
            user?.education?.length,
            user?.experience?.length
        ];
        const completedFields = profileFields.filter(Boolean).length;

        res.render("student/dashboard", {
            title: "CareerForge Dashboard",
            activePage: "dashboard",
            user: { ...req.session.user, ...user },
            stats: {
                totalResumes: resumeCount,
                profileCompletion: Math.round((completedFields / profileFields.length) * 100)
            }
        });
    } catch (error) {
        console.log("DASHBOARD ERROR:", error);
        next(error);
    }
});

app.get("/resume-builder", isStudent, (req, res) => {
    res.render("student/resume-builder", {
        title: "Builder | CareerForge",
        activePage: "builder",
        user: req.session.user,
        isEditing: false
    });
});

app.get("/profile", isStudent, async (req, res, next) => {
    try {
        const profile = await User.findById(req.session.user.id).lean();
        res.render("student/profile", {
            title: "Profile | CareerForge",
            activePage: "profile",
            user: { ...req.session.user, ...profile },
            profile,
            message: req.query.success || null,
            error: req.query.error || null
        });
    } catch (error) {
        console.log("PROFILE GET ERROR:", error);
        next(error);
    }
});

app.post("/profile", isStudent, upload.single("profileImage"), async (req, res, next) => {
    try {
        const { name, phone, location, headline, bio, skills, education, experience } = req.body;
        const user = await User.findById(req.session.user.id);

        user.name = (name || "").trim() || user.name;
        user.phone = (phone || "").trim();
        user.location = (location || "").trim();
        user.headline = (headline || "").trim();
        user.bio = (bio || "").trim();
        user.skills = (skills || "").split(",").map((skill) => skill.trim()).filter(Boolean);
        user.education = parseProfileLines(education, ["degree", "institution", "year"]);
        user.experience = parseProfileLines(experience, ["role", "company", "duration", "description"]);

        if (req.file) {
            user.profileImage = `/uploads/${path.basename(req.file.filename)}`;
        }

        await user.save();

        req.session.user.name = user.name;
        req.session.user.profileImage = user.profileImage;

        res.redirect("/profile?success=Profile updated successfully");
    } catch (error) {
        console.log("PROFILE ERROR:", error);
        res.redirect("/profile?error=Could not update profile");
    }
});

app.get("/admin/dashboard", isAdmin, (req, res) => {
    res.render("admin/dashboard", {
        title: "Admin Dashboard | CareerForge",
        activePage: "dashboard",
        user: req.session.user
    });
});

app.post("/logout", (req, res) => {
    req.session.destroy(() => {
        res.clearCookie("connect.sid");
        res.redirect("/login");
    });
});

app.use((req, res) => {
    res.status(404).render("404", {
        title: "Page Not Found | CareerForge",
        user: req.session.user || null
    });
});

app.use((err, req, res, next) => {
    console.error("UNHANDLED ERROR:", err);
    res.status(500).render("500", {
        title: "Something Went Wrong | CareerForge",
        user: req.session.user || null
    });
});

function parseProfileLines(value, keys) {
    return (value || "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
            const parts = line.split("|").map((part) => part.trim());
            return keys.reduce((entry, key, index) => {
                entry[key] = parts[index] || "";
                return entry;
            }, {});
        });
}

async function removeJobCollections() {
    const collections = await mongoose.connection.db.listCollections().toArray();
    const existingNames = collections.map((collection) => collection.name);

    for (const collectionName of ["jobs", "savedjobs", "applications"]) {
        if (existingNames.includes(collectionName)) {
            await mongoose.connection.db.dropCollection(collectionName);
            console.log(`Removed unused collection: ${collectionName}`);
        }
    }
}

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});