const Resume = require("../models/Resume");
const express = require("express");
const ejs = require("ejs");
const puppeteer = require("puppeteer");
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");
const { isLoggedIn, isStudent } = require("../middleware/authMiddleware");

const router = express.Router();

const projectRoot = path.join(__dirname, "..");

function parseSection(value) {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        return String(value)
            .split("\n")
            .filter(Boolean)
            .map((line) => ({ text: line }));
    }
}

function normalizeSkills(value) {
    return parseSection(value)
        .flatMap((skill) => typeof skill === "string" ? skill.split(",") : [skill.name || skill.text || ""])
        .map((skill) => skill.trim())
        .filter(Boolean);
}

function getImageMimeType(filePath) {
    const extension = path.extname(filePath).toLowerCase();
    const mimeTypes = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".gif": "image/gif",
        ".webp": "image/webp",
        ".bmp": "image/bmp",
        ".svg": "image/svg+xml"
    };
    return mimeTypes[extension] || "image/jpeg";
}

function resolveLocalAssetPath(source) {
    const normalized = String(source || "").replace(/\\/g, "/").replace(/^\/+/, "");
    if (!normalized) return "";

    if (/^[a-zA-Z]:\//.test(normalized) && fs.existsSync(normalized)) {
        return normalized;
    }

    const candidates = [
        path.join(projectRoot, normalized),
        path.join(projectRoot, "uploads", path.basename(normalized))
    ];

    return candidates.find((candidate) => fs.existsSync(candidate)) || "";
}

function resolvePhotoSource(photo) {
    const source = String(photo || "").trim();
    if (!source) return "";
    if (/^(https?:|data:)/i.test(source)) return source;

    const localPath = resolveLocalAssetPath(source);
    if (localPath) {
        const image = fs.readFileSync(localPath);
        return `data:${getImageMimeType(localPath)};base64,${image.toString("base64")}`;
    }

    return source;
}

function getPdfViewModel(data) {
    const resume = typeof data.toObject === "function" ? data.toObject() : { ...data };
    const selectedTemplate = resumeTemplates.includes(resume.template) ? resume.template : "modern-professional";
    const photoSource = resolvePhotoSource(resume.photo);

    return {
        resume,
        selectedTemplate,
        photoSource,
        showPhoto: selectedTemplate !== "ats-minimal" && Boolean(photoSource),
        experienceItems: parseSection(resume.experience),
        educationItems: parseSection(resume.education),
        projectItems: parseSection(resume.projects),
        certificationItems: parseSection(resume.certifications),
        skillsArray: normalizeSkills(resume.skills),
        baseCss: fs.readFileSync(path.join(projectRoot, "public", "css", "style.css"), "utf8"),
        dashboardCss: fs.readFileSync(path.join(projectRoot, "public", "css", "dashboard.css"), "utf8"),
        pdfCss: fs.readFileSync(path.join(__dirname, "..", "public", "css", "pdf.css"), "utf8"),
        assetPath: (assetUrl) => pathToFileURL(path.join(__dirname, "..", "public", assetUrl.replace(/^\/+/, ""))).href
    };
}

async function waitForImages(page) {
    await page.evaluate(async () => {
        const images = Array.from(document.images);
        await Promise.all(images.map((image) => {
            if (image.complete && image.naturalWidth > 0) return Promise.resolve();
            if (image.decode) return image.decode().catch(() => undefined);
            return new Promise((resolve) => {
                image.onload = resolve;
                image.onerror = resolve;
            });
        }));
    });
}

async function generatePDF(data) {
    const viewModel = getPdfViewModel(data);
    const pdfTemplatePath = pdfTemplateFiles[viewModel.selectedTemplate] || pdfTemplateFiles["modern-professional"];

    const html = await ejs.renderFile(pdfTemplatePath, viewModel);

    const browser = await puppeteer.launch({ headless: "new" });

    try {
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: "networkidle0" });
        await waitForImages(page);

        return await page.pdf({
            format: "A4",
            printBackground: true,
            preferCSSPageSize: true
        });
    } finally {
        await browser.close();
    }
}

const resumeTemplates = [
    "modern-professional",
    "corporate-executive",
    "ats-minimal",
    "dark-professional",
    "black-luxury",
    "creative-portfolio"
];

const pdfTemplateFiles = {
    "modern-professional": path.join(__dirname, "..", "views", "student", "pdf-templates", "modern-professional.ejs"),
    "corporate-executive": path.join(__dirname, "..", "views", "student", "pdf-templates", "corporate-executive.ejs"),
    "ats-minimal": path.join(__dirname, "..", "views", "student", "pdf-templates", "ats-minimal.ejs"),
    "dark-professional": path.join(__dirname, "..", "views", "student", "pdf-templates", "dark-professional.ejs"),
    "black-luxury": path.join(__dirname, "..", "views", "student", "pdf-templates", "black-luxury.ejs"),
    "creative-portfolio": path.join(__dirname, "..", "views", "student", "pdf-templates", "creative-portfolio.ejs")
};

async function verifyResumeOwnership(resumeId, userId) {
    const resume = await Resume.findById(resumeId);
    if (!resume) return null;
    if (resume.userId.toString() !== userId.toString()) return null;
    return resume;
}

router.get("/resume/view/:id", isLoggedIn, async (req, res, next) => {
    try {
        const resume = await verifyResumeOwnership(req.params.id, req.session.user?.id);
        if (!resume) return res.status(403).send("Resume not found or access denied");

        res.render("student/resume-view", {
            title: resume.name || "Resume",
            activePage: "resumes",
            resume,
            user: req.session.user
        });
    } catch (error) {
        console.log("VIEW ERROR:", error);
        next(error);
    }
});

router.get("/resume/edit/:id", isStudent, async (req, res, next) => {
    try {
        const resume = await verifyResumeOwnership(req.params.id, req.session.user?.id);
        if (!resume) return res.status(403).send("Resume not found or access denied");

        res.render("student/resume-builder", {
            title: "Edit Resume | CareerForge",
            activePage: "builder",
            resume,
            user: req.session.user,
            isEditing: true
        });
    } catch (error) {
        console.log("EDIT GET ERROR:", error);
        next(error);
    }
});

router.post("/resume/edit/:id", isStudent, async (req, res, next) => {
    try {
        const resume = await verifyResumeOwnership(req.params.id, req.session.user?.id);
        if (!resume) return res.status(403).json({ success: false, message: "Access denied" });

        const { template, name, title, email, phone, location, linkedin, github, photo, summary, experience, education, projects, certifications, skills } = req.body;

        resume.template = template ?? resume.template;
        resume.name = name ?? resume.name;
        resume.title = title ?? "";
        resume.email = email ?? "";
        resume.phone = phone ?? "";
        resume.location = location ?? "";
        resume.linkedin = linkedin ?? "";
        resume.github = github ?? "";
        resume.photo = photo ?? "";
        resume.summary = summary ?? "";
        resume.experience = experience ?? "";
        resume.education = education ?? "";
        resume.projects = projects ?? "";
        resume.certifications = certifications ?? "";
        resume.skills = skills ?? "";

        await resume.save();

        res.json({ success: true, message: "Resume updated successfully", resumeId: resume._id });
    } catch (error) {
        console.log("EDIT POST ERROR:", error);
        next(error);
    }
});

router.post("/resume/delete/:id", isStudent, async (req, res, next) => {
    try {
        const resume = await Resume.findById(req.params.id);
        if (!resume) return res.status(404).redirect("/my-resumes?error=Resume not found");

        if (resume.userId.toString() !== req.session.user?.id.toString()) {
            return res.status(403).redirect("/my-resumes?error=Access denied");
        }

        await Resume.findByIdAndDelete(req.params.id);
        res.redirect("/my-resumes?success=Resume deleted successfully");
    } catch (error) {
        console.log("DELETE ERROR:", error);
        next(error);
    }
});

router.get("/resume/download/:id", isStudent, async (req, res, next) => {
    try {
        const resume = await verifyResumeOwnership(req.params.id, req.session.user?.id);
        if (!resume) return res.status(403).send("Resume not found or access denied");

        const pdf = await generatePDF(resume);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="${resume.name || "resume"}.pdf"`);
        res.send(pdf);
    } catch (error) {
        console.log("DOWNLOAD ERROR:", error);
        next(error);
    }
});

router.post("/download-pdf", isStudent, async (req, res, next) => {
    try {
        const data = req.body;

        await Resume.create({
            userId: req.session.user.id,
            template: data.template,
            name: data.name,
            title: data.title,
            email: data.email,
            phone: data.phone,
            location: data.location,
            linkedin: data.linkedin,
            github: data.github,
            photo: data.photo,
            summary: data.summary,
            experience: data.experience,
            education: data.education,
            projects: data.projects,
            certifications: data.certifications,
            skills: data.skills
        });

        const pdf = await generatePDF(data);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", "attachment; filename=resume.pdf");
        res.send(pdf);
    } catch (error) {
        console.log("PDF ERROR:", error);
        next(error);
    }
});

router.get("/my-resumes", isStudent, async (req, res, next) => {
    try {
        const resumes = await Resume.find({ userId: req.session.user?.id })
            .sort({ createdAt: -1 });

        res.render("student/my-resumes", {
            title: "My Resumes | CareerForge",
            activePage: "resumes",
            resumes,
            user: req.session.user
        });
    } catch (error) {
        console.log(error);
        next(error);
    }
});

module.exports = router;