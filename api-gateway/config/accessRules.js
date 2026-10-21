// =====================================================================
// ROLE-BASED ACCESS CONTROL (RBAC) TABLE
// ---------------------------------------------------------------------
// Every request that reaches the API Gateway is checked against this
// table BEFORE it is forwarded to a microservice.
//
//  public: true      -> no token needed (register / login)
//  roles: [...]      -> a valid JWT is needed AND the token role must
//                       be in this list
//  not in the table  -> 404 (default deny)
// =====================================================================

const ADMIN = "admin";
const STUDENT = "student";

const accessRules = [
    // ---------------- Registration Service (3001) ----------------
    { method: "POST",   path: "/register/userregister",        public: true },
    { method: "GET",    path: "/register/viewallstudents",     roles: [ADMIN] },
    { method: "DELETE", path: "/register/deletestudent",       roles: [ADMIN] },

    // ---------------- Login Service (3002) ----------------
    { method: "POST",   path: "/auth/login",                   public: true },
    { method: "GET",    path: "/auth/myprofile",               roles: [ADMIN, STUDENT] },
    { method: "PUT",    path: "/auth/changepassword",          roles: [ADMIN, STUDENT] },

    // ---------------- Course Service (3003) ----------------
    { method: "POST",   path: "/course/addcourse",             roles: [ADMIN] },
    { method: "PUT",    path: "/course/updatecourse/:id",      roles: [ADMIN] },
    { method: "DELETE", path: "/course/deletecourse/:id",      roles: [ADMIN] },
    { method: "GET",    path: "/course/enrollments",           roles: [ADMIN] },
    { method: "GET",    path: "/course/viewallcourse",         roles: [ADMIN, STUDENT] },
    { method: "GET",    path: "/course/searchcourse",          roles: [ADMIN, STUDENT] },
    { method: "GET",    path: "/course/viewcourse/:id",        roles: [ADMIN, STUDENT] },
    { method: "POST",   path: "/course/enroll/:courseId",      roles: [STUDENT] },
    { method: "GET",    path: "/course/mycourses",             roles: [STUDENT] },
    { method: "DELETE", path: "/course/unenroll/:courseId",    roles: [STUDENT] },

    // ---------------- Lesson Service (3004) ----------------
    { method: "POST",   path: "/lesson/addlesson",             roles: [ADMIN] },
    { method: "PUT",    path: "/lesson/updatelesson/:id",      roles: [ADMIN] },
    { method: "DELETE", path: "/lesson/deletelesson/:id",      roles: [ADMIN] },
    { method: "GET",    path: "/lesson/progressreport/:courseId", roles: [ADMIN] },
    { method: "GET",    path: "/lesson/viewlessons/:courseId", roles: [ADMIN, STUDENT] },
    { method: "GET",    path: "/lesson/viewlesson/:id",        roles: [ADMIN, STUDENT] },
    { method: "POST",   path: "/lesson/completelesson/:id",    roles: [STUDENT] },
    { method: "GET",    path: "/lesson/myprogress/:courseId",  roles: [STUDENT] }
];

// Convert "/course/viewcourse/:id" into a regular expression
const compiledRules = accessRules.map((rule) => ({
    ...rule,
    regex: new RegExp(
        "^" + rule.path.replace(/:[^/]+/g, "[^/]+") + "/?$"
    )
}));

const findRule = (method, path) =>
    compiledRules.find(
        (rule) => rule.method === method && rule.regex.test(path)
    );

module.exports = {
    accessRules,
    findRule
};
