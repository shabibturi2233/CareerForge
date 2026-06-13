const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },

    email: {
        type: String,
        required: true,
        unique: true
    },

    password: {
        type: String,
        required: true
    },

    role: {
        type: String,
        enum: ["student", "admin"],
        default: "student"
    },

    profileImage: {
        type: String,
        default: ""
    },

    phone: {
        type: String,
        default: ""
    },

    location: {
        type: String,
        default: ""
    },

    headline: {
        type: String,
        default: ""
    },

    bio: {
        type: String,
        default: ""
    },

    skills: [{
        type: String
    }],

    education: [{
        degree: String,
        institution: String,
        year: String
    }],

    experience: [{
        role: String,
        company: String,
        duration: String,
        description: String
    }],

}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);
