module.exports.isLoggedIn = (req, res, next) => {
    if (!req.session.user) {
        return res.redirect("/login");
    }
    next();
};

module.exports.isStudent = (req, res, next) => {
    if (!req.session.user) {
        return res.redirect("/login");
    }
    if (req.session.user.role !== "student") {
        return res.status(403).send("Access denied. Student role required.");
    }
    next();
};

module.exports.isAdmin = (req, res, next) => {
    if (!req.session.user) {
        return res.redirect("/login");
    }
    if (req.session.user.role !== "admin") {
        return res.status(403).send("Access denied. Admin role required.");
    }
    next();
};
