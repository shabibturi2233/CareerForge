let selectedTemplate = "modern-professional";

const sectionConfig = {
    education: [
        ["degree", "Degree"],
        ["institution", "Institution"],
        ["year", "Year"]
    ],
    experience: [
        ["role", "Role"],
        ["company", "Company"],
        ["duration", "Duration"],
        ["description", "Description"]
    ],
    projects: [
        ["name", "Project name"],
        ["description", "Description"],
        ["link", "Link"]
    ],
    certifications: [
        ["name", "Certification"],
        ["issuer", "Issuer"],
        ["year", "Year"]
    ]
};

const resumeState = {
    education: [],
    experience: [],
    projects: [],
    certifications: [],
    skills: []
};

function escapeHTML(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function getResumeState() {
    const stateTag = document.getElementById("resume-state");
    if (!stateTag) return { currentResumeId: "", isEditing: false, resume: {} };

    try {
        return JSON.parse(stateTag.textContent || "{}");
    } catch (error) {
        console.warn("Could not parse resume state", error);
        return { currentResumeId: "", isEditing: false, resume: {} };
    }
}

function parseStoredArray(value, fallbackKeys = []) {
    if (!value) return [];
    try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        return String(value)
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => {
                if (!fallbackKeys.length) return line;
                return { [fallbackKeys[0]]: line };
            });
    }
}

function syncHidden(section) {
    const input = document.getElementById(section);
    if (input) input.value = JSON.stringify(resumeState[section]);
}

function setTemplate(template) {
    selectedTemplate = template;

    document.querySelectorAll(".template-btn").forEach((button) => {
        button.classList.toggle("active", button.dataset.template === template);
    });

    const card = document.getElementById("resume-card");
    if (card) {
        card.className = `resume-card ${template}`;
    }

    updatePreview();
}

function setText(targetId, value) {
    const target = document.getElementById(targetId);
    if (target) target.textContent = value || "";
}

function renderEntryEditor(section, item, index) {
    const fields = sectionConfig[section];
    return `
        <article class="dynamic-entry" data-index="${index}">
            <div class="dynamic-entry-fields">
                ${fields.map(([key, label]) => `
                    <label>${label}
                        ${key === "description"
                            ? `<textarea rows="3" data-dynamic-field="${section}.${index}.${key}" placeholder="${label}">${escapeHTML(item[key])}</textarea>`
                            : `<input type="text" data-dynamic-field="${section}.${index}.${key}" value="${escapeHTML(item[key])}" placeholder="${label}">`}
                    </label>
                `).join("")}
            </div>
            <button type="button" class="btn btn-sm btn-danger" onclick="deleteEntry('${section}', ${index})">Delete</button>
        </article>
    `;
}

function renderSectionEditor(section) {
    const list = document.getElementById(`${section}-list`);
    if (!list) return;

    list.innerHTML = resumeState[section].map((item, index) => renderEntryEditor(section, item, index)).join("");

    list.querySelectorAll("[data-dynamic-field]").forEach((input) => {
        input.addEventListener("input", (event) => {
            const [, index, key] = event.currentTarget.dataset.dynamicField.split(".");
            resumeState[section][Number(index)][key] = event.currentTarget.value;
            syncHidden(section);
            updatePreview();
        });
    });
}

function addEntry(section) {
    const fields = sectionConfig[section];
    const emptyItem = fields.reduce((item, [key]) => {
        item[key] = "";
        return item;
    }, {});
    resumeState[section].push(emptyItem);
    renderSectionEditor(section);
    syncHidden(section);
    updatePreview();
}

function deleteEntry(section, index) {
    resumeState[section].splice(index, 1);
    renderSectionEditor(section);
    syncHidden(section);
    updatePreview();
}

function addEducation() {
    addEntry("education");
}

function addExperience() {
    addEntry("experience");
}

function addProject() {
    addEntry("projects");
}

function addCertification() {
    addEntry("certifications");
}

function renderSkillsEditor() {
    const list = document.getElementById("skills-list");
    if (!list) return;

    list.innerHTML = "";
    resumeState.skills.forEach((skill, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "skill-chip";
        button.textContent = `${skill} x`;
        button.addEventListener("click", () => {
            resumeState.skills.splice(index, 1);
            syncHidden("skills");
            renderSkillsEditor();
            updatePreview();
        });
        list.appendChild(button);
    });
}

function addSkill() {
    const input = document.getElementById("skill-input");
    const value = (input?.value || "").trim();
    if (!value) return;
    if (!resumeState.skills.includes(value)) {
        resumeState.skills.push(value);
    }
    input.value = "";
    syncHidden("skills");
    renderSkillsEditor();
    updatePreview();
}

function renderPreviewEntries(targetId, section, primaryKeys, secondaryKeys = []) {
    const target = document.getElementById(targetId);
    if (!target) return;

    target.innerHTML = "";
    resumeState[section].filter((item) => Object.values(item).some(Boolean)).forEach((item) => {
        const entry = document.createElement("div");
        entry.className = "preview-entry";

        const primary = primaryKeys.map((key) => item[key]).filter(Boolean).join(" - ");
        const secondary = secondaryKeys.map((key) => item[key]).filter(Boolean).join(" | ");

        if (primary) {
            const strong = document.createElement("strong");
            strong.textContent = primary;
            entry.appendChild(strong);
        }
        if (secondary) {
            const small = document.createElement("span");
            small.textContent = secondary;
            entry.appendChild(small);
        }
        if (item.description) {
            const paragraph = document.createElement("p");
            paragraph.textContent = item.description;
            entry.appendChild(paragraph);
        }
        target.appendChild(entry);
    });
}

function updateSkillsPreview() {
    const preview = document.getElementById("p-skills");
    if (!preview) return;

    preview.innerHTML = "";
    resumeState.skills.forEach((skill) => {
        const span = document.createElement("span");
        span.textContent = skill;
        preview.appendChild(span);
    });
}

function updatePreviewPhoto() {
    const photo = document.getElementById("p-photo");
    const input = document.getElementById("photo");
    if (!photo) return;

    const value = input?.value || "";
    photo.src = value;
    photo.style.display = value && selectedTemplate !== "ats-minimal" ? "block" : "none";
}

function updatePreview() {
    const fieldMap = {
        name: "p-name",
        title: "p-title",
        email: "p-email",
        phone: "p-phone",
        location: "p-location",
        linkedin: "p-linkedin",
        github: "p-github",
        summary: "p-summary"
    };

    Object.entries(fieldMap).forEach(([inputId, targetId]) => {
        const input = document.getElementById(inputId);
        setText(targetId, input?.value || "");
    });

    updatePreviewPhoto();
    renderPreviewEntries("p-experience", "experience", ["role"], ["company", "duration"]);
    renderPreviewEntries("p-education", "education", ["degree"], ["institution", "year"]);
    renderPreviewEntries("p-projects", "projects", ["name"], ["link"]);
    renderPreviewEntries("p-certifications", "certifications", ["name"], ["issuer", "year"]);
    updateSkillsPreview();
}

function getResumePayload() {
    ["education", "experience", "projects", "certifications", "skills"].forEach(syncHidden);

    return {
        template: selectedTemplate,
        name: document.getElementById("resume-name")?.value || document.getElementById("name")?.value || "",
        title: document.getElementById("title")?.value || "",
        email: document.getElementById("email")?.value || "",
        phone: document.getElementById("phone")?.value || "",
        location: document.getElementById("location")?.value || "",
        linkedin: document.getElementById("linkedin")?.value || "",
        github: document.getElementById("github")?.value || "",
        photo: document.getElementById("photo")?.value || "",
        summary: document.getElementById("summary")?.value || "",
        experience: document.getElementById("experience")?.value || "[]",
        education: document.getElementById("education")?.value || "[]",
        projects: document.getElementById("projects")?.value || "[]",
        certifications: document.getElementById("certifications")?.value || "[]",
        skills: document.getElementById("skills")?.value || "[]"
    };
}

function validateResume(data) {
    if (!data.name.trim()) {
        alert("Please enter a resume name or full name.");
        return false;
    }
    if (data.email && !/^\S+@\S+\.\S+$/.test(data.email)) {
        alert("Please enter a valid email address.");
        return false;
    }
    return true;
}

async function downloadPDF() {
    const data = getResumePayload();
    if (!validateResume(data)) return;

    try {
        const response = await fetch("/download-pdf", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            alert("Error downloading PDF");
            return;
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${data.name || "resume"}.pdf`;
        link.click();
        window.URL.revokeObjectURL(url);
        window.location.href = "/my-resumes";
    } catch (error) {
        console.log("Download Error:", error);
        alert("Error downloading PDF");
    }
}

async function saveResume() {
    const state = getResumeState();
    if (!state.currentResumeId) {
        alert("Resume ID not found.");
        return;
    }

    const data = getResumePayload();
    if (!validateResume(data)) return;

    try {
        const response = await fetch(`/resume/edit/${state.currentResumeId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data)
        });

        const result = await response.json();
        if (result.success) {
            window.location.href = "/my-resumes";
            return;
        }
        alert(result.message || "Error saving resume");
    } catch (error) {
        console.log("Save Error:", error);
        alert("Error saving resume");
    }
}

function generateSummary() {
    const title = document.getElementById("title")?.value || "professional";
    const summary = document.getElementById("summary");
    if (summary && !summary.value.trim()) {
        summary.value = `Results-focused ${title} with hands-on experience delivering reliable projects, collaborating across teams, and improving user outcomes.`;
        updatePreview();
    }
}

function recommendSkills() {
    ["Communication", "Problem Solving", "Project Collaboration"].forEach((skill) => {
        if (!resumeState.skills.includes(skill)) resumeState.skills.push(skill);
    });
    syncHidden("skills");
    renderSkillsEditor();
    updatePreview();
}

function generateSuggestions() {
    const list = document.getElementById("ai-suggestions");
    if (!list) return;

    list.innerHTML = "";
    [
        "Use action verbs at the start of experience bullets.",
        "Add numbers such as revenue, time saved, users served, or performance gains.",
        "Match your skills section to the role you are applying for."
    ].forEach((suggestion) => {
        const item = document.createElement("li");
        item.textContent = suggestion;
        list.appendChild(item);
    });
}

document.addEventListener("DOMContentLoaded", () => {
    const state = getResumeState();
    selectedTemplate = state.resume?.template || "modern-professional";

    resumeState.education = parseStoredArray(state.resume?.education, ["degree"]);
    resumeState.experience = parseStoredArray(state.resume?.experience, ["role"]);
    resumeState.projects = parseStoredArray(state.resume?.projects, ["name"]);
    resumeState.certifications = parseStoredArray(state.resume?.certifications, ["name"]);
    resumeState.skills = parseStoredArray(state.resume?.skills)
        .flatMap((skill) => typeof skill === "string" ? skill.split(",") : [skill.name || skill.text || ""])
        .map((skill) => skill.trim())
        .filter(Boolean);

    ["education", "experience", "projects", "certifications"].forEach((section) => {
        renderSectionEditor(section);
        syncHidden(section);
    });
    syncHidden("skills");
    renderSkillsEditor();
    setTemplate(selectedTemplate);

    document.querySelectorAll("#resume-name, #name, #title, #email, #phone, #location, #linkedin, #github, #photo, #summary")
        .forEach((input) => input.addEventListener("input", updatePreview));

    document.getElementById("skill-input")?.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            addSkill();
        }
    });

    updatePreview();
});
