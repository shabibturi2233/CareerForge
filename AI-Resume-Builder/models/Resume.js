const mongoose = require("mongoose");

const resumeSchema = new mongoose.Schema({

    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },

    template: String,

    name: String,
    title: String,
    email: String,
    phone: String,
    location: String,
    linkedin: String,
    github: String,
    photo: String,

    summary: String,

    experience: String,
    education: String,
    projects: String,
    certifications: String,
    skills: String,

}, { timestamps: true });

module.exports = mongoose.model("Resume", resumeSchema);
