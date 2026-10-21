# English Online Learning Platform

### Role-Based Microservices with JWT, API Gateway, Docker and Nginx Load Balancing on AWS EC2

| | |
|---|---|
| **Course** | CLD 376 – Cloud Native |
| **Student** | KIM Soklin |
| **Project type** | Backend only (no frontend), tested with Postman |
| **Tech stack** | Node.js 24, Express 5, MongoDB Atlas (Mongoose), JWT, bcrypt, http-proxy-middleware, Axios, Docker, Docker Compose, Nginx, AWS EC2 (Ubuntu) |
| **Source code** | `https://github.com/<your-github-username>/english-learning-platform` |

---

## 1. Project Overview

The English Online Learning Platform is a backend-focused microservices application that supports online English learning.

- **Students** register, log in, browse English courses, enroll, open lessons, mark lessons as completed (with an optional quiz score) and track their learning progress.
- **Admins** create, update and delete courses and lessons, and monitor students, enrollments and learning progress.

Each major function is an independent microservice with its own responsibility and its own database. The **API Gateway** is the single entry point for every client request and enforces **JWT authentication and Role-Based Access Control (RBAC)**. The Course and Lesson services run as **two instances each on two different EC2 servers**, and an **Nginx load balancer** spreads requests between them.

### 1.1 Project Goals

1. Implement a backend system using a microservices architecture.
2. Implement JWT-based authentication and role-based authorization at the API Gateway.
3. Provide separate functionality for the **Admin** and **Student** roles.
4. Persist all data in MongoDB (one database per business domain).
5. Demonstrate communication between services (client → gateway → service, and service → service).
6. Containerize every service with Docker and deploy them to separate EC2 instances.
7. Demonstrate load balancing with multiple running instances.

### 1.2 How this project meets the assignment requirements

| Requirement | How it is met |
|---|---|
| Minimum 2 roles | `admin` and `student` |
| 3 common microservices | API Gateway, Registration, Login |
| 2 member-specific microservices | Course Service, Lesson Service (total = **5 microservices**) |
| Role-based authentication with JWT | Login issues JWT with `role`; Gateway verifies token and checks role for every route (`api-gateway/config/accessRules.js`) |
| Minimum 2–3 APIs per service, connected to DB | Registration 3, Login 3, Course 10, Lesson 8 — all use MongoDB |
| Backend only + database | Express APIs + MongoDB Atlas, no UI |
| Deploy to different EC2 instances, test with Postman | 3 EC2 instances (limit is 3/4), Postman collection included |
| Load balancing | Nginx round-robin across 2 Course + 2 Lesson instances on 2 EC2s |
| Docker | Every service has a Dockerfile; Docker Compose files for local and EC2 |

---

## 2. User Roles and Permissions

| Feature | Admin | Student |
|---|:---:|:---:|
| Register an account (admin needs secret `adminKey`) | ✅ | ✅ |
| Login and get JWT | ✅ | ✅ |
| View own profile / change password | ✅ | ✅ |
| View / search / view one course | ✅ (all, incl. unpublished) | ✅ (published only) |
| Add / update / delete course | ✅ | ❌ |
| Enroll / unenroll / view my courses | ❌ | ✅ |
| Add / update / delete lesson | ✅ | ❌ |
| View lessons of a course / one lesson | ✅ | ✅ (only if enrolled) |
| Complete lesson, view my progress | ❌ | ✅ |
| View all students, delete student | ✅ | ❌ |
| View all enrollments, student progress report | ✅ | ❌ |

---

## 3. System Architecture

### 3.1 Architecture Diagram

```
                                 ┌──────────────────────┐
                                 │       POSTMAN         │
                                 │  (client / tester)    │
                                 └──────────┬───────────┘
                                            │  http://<EC2-1 PUBLIC IP>:3000
╔═══════════════════════════════════════════▼═══════════════════════════════════════════╗
║  EC2-1  "Gateway Server"                                                               ║
║                                                                                        ║
║   ┌────────────────────────────────────────────────────────────────┐                   ║
║   │                API GATEWAY  :3000  (only public port)          │                   ║
║   │  1. strip fake identity headers                                │                   ║
║   │  2. RBAC table: find route → public? → verify JWT → check role │                   ║
║   │  3. add x-gateway-key + x-user-id / email / role headers       │                   ║
║   └───────┬──────────────────┬─────────────────────────┬───────────┘                   ║
║           │ /register        │ /auth                   │ /course , /lesson             ║
║   ┌───────▼────────┐ ┌───────▼────────┐      ┌─────────▼──────────────┐                ║
║   │ REGISTRATION   │ │ LOGIN          │      │ NGINX LOAD BALANCER :80 │                ║
║   │ SERVICE :3001  │ │ SERVICE :3002  │      │ round robin + failover  │                ║
║   └───────┬────────┘ └───────┬────────┘      └─────┬─────────────┬────┘                ║
╚═══════════│══════════════════│═════════════════════│═════════════│═════════════════════╝
            │                  │            private IP│             │private IP
            │                  │       ╔══════════════▼═════╗ ╔═════▼══════════════╗
            │                  │       ║ EC2-2 "App Server 1"║ ║ EC2-3 "App Server 2"║
            │                  │       ║ ┌────────────────┐ ║ ║ ┌────────────────┐ ║
            │                  │       ║ │ COURSE  :3003  │◄╫─╫►│ COURSE  :3003  │ ║
            │                  │       ║ └──────▲─────────┘ ║ ║ └──────▲─────────┘ ║
            │                  │       ║        │ axios     ║ ║        │ axios     ║
            │                  │       ║ ┌──────▼─────────┐ ║ ║ ┌──────▼─────────┐ ║
            │                  │       ║ │ LESSON  :3004  │ ║ ║ │ LESSON  :3004  │ ║
            │                  │       ║ └────────────────┘ ║ ║ └────────────────┘ ║
            │                  │       ╚═════════╤══════════╝ ╚═════════╤══════════╝
            ▼                  ▼                 ▼                      ▼
   ┌──────────────────────────────────────────────────────────────────────────────┐
   │                         MongoDB Atlas (cloud cluster)                        │
   │   elp_auth: users     elp_course: courses, enrollments                       │
   │                       elp_lesson: lessons, progresses                        │
   └──────────────────────────────────────────────────────────────────────────────┘
```

### 3.2 Request Flow Example – "Student completes a lesson"

1. Postman sends `POST http://<EC2-1>:3000/lesson/completelesson/:id` with `Authorization: Bearer <student JWT>`.
2. **API Gateway** finds the rule `POST /lesson/completelesson/:id → [student]`, verifies the JWT signature and expiry, checks `role === "student"`.
3. Gateway forwards the request to **Nginx** and adds headers `x-gateway-key`, `x-user-id`, `x-user-email`, `x-user-role`.
4. **Nginx** sends it to Lesson Service on **EC2-2 or EC2-3** (round robin).
5. **Lesson Service** checks `x-gateway-key`, then calls **Course Service** (`GET /internal/enrollments/check`) to confirm the student is enrolled.
6. Lesson Service saves a `progresses` document and calculates the percentage.
7. If all lessons are done, Lesson Service calls **Course Service** (`PUT /internal/enrollments/complete`) to mark the enrollment `completed`.
8. The response returns to Postman with `servedBy: "lesson-service@EC2-2"` (or `@EC2-3`).

### 3.3 EC2 Deployment Plan (3 instances – within the 3/4 limit)

| EC2 | Name | Containers (Docker Compose file) | Public ports (Security Group) |
|---|---|---|---|
| EC2-1 | Gateway Server | `api-gateway`, `registration-service`, `login-service`, `load-balancer` (`docker-compose.ec2-gateway.yml`) | 22 (My IP), **3000 (Anywhere)** |
| EC2-2 | App Server 1 | `course-service`, `lesson-service` (`docker-compose.ec2-app.yml`, `SERVER_NAME=EC2-2`) | 22 (My IP), 3003-3004 (**EC2-1 only**) |
| EC2-3 | App Server 2 | `course-service`, `lesson-service` (`docker-compose.ec2-app.yml`, `SERVER_NAME=EC2-3`) | 22 (My IP), 3003-3004 (**EC2-1 only**) |

---

## 4. Microservices – Name, Port, URL and APIs

All client URLs go through the gateway: **`BASE = http://<EC2-1 PUBLIC IP>:3000`**

| # | Microservice | Port | Runs on | Internal URL | Database | Main Responsibility |
|---|---|---|---|---|---|---|
| 1 | API Gateway | **3000** | EC2-1 | `http://<EC2-1 PUBLIC IP>:3000` | – | Single entry point, JWT verification, RBAC, routing |
| 2 | Registration Service | **3001** | EC2-1 | `http://registration-service:3001` | `elp_auth` | Account creation, student management |
| 3 | Login Service | **3002** | EC2-1 | `http://login-service:3002` | `elp_auth` | Login, JWT generation, profile, password |
| 4 | Course Service ×2 | **3003** | EC2-2, EC2-3 | `http://<EC2-2/3 PRIVATE IP>:3003` | `elp_course` | Courses and enrollments |
| 5 | Lesson Service ×2 | **3004** | EC2-2, EC2-3 | `http://<EC2-2/3 PRIVATE IP>:3004` | `elp_lesson` | Lessons and learning progress |
| – | Nginx Load Balancer | **80** (internal) | EC2-1 | `http://load-balancer:80` | – | Round-robin + failover for Course/Lesson |

### 4.1 API Gateway (3000)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `BASE/` | Public | Gateway status and service list |
| GET | `BASE/health` | Public | Health check |
| ALL | `BASE/register/*` | see below | Proxy → Registration Service |
| ALL | `BASE/auth/*` | see below | Proxy → Login Service |
| ALL | `BASE/course/*` | see below | Proxy → Nginx → Course Service |
| ALL | `BASE/lesson/*` | see below | Proxy → Nginx → Lesson Service |

### 4.2 Registration Service (3001)

| Method | URL | Role | Description |
|---|---|---|---|
| POST | `BASE/register/userregister` | Public | Register a student (or an admin with `adminKey`). Duplicate email → 409 |
| GET | `BASE/register/viewallstudents` | Admin | List all students (optional `?englishLevel=Beginner`) |
| DELETE | `BASE/register/deletestudent?email=` | Admin | Delete a student by email |

Example body – `POST /register/userregister`
```json
{ "name": "Dara Sok", "email": "dara@gmail.com", "password": "pass123", "phone": "012345678", "englishLevel": "Beginner" }
```
Admin: add `"role": "admin", "adminKey": "<ADMIN_REGISTER_KEY>"`.

### 4.3 Login Service (3002)

| Method | URL | Role | Description |
|---|---|---|---|
| POST | `BASE/auth/login` | Public | Login with `email`, `password`, `role` → returns JWT (1h) |
| GET | `BASE/auth/myprofile` | Admin, Student | View own profile (password hidden) |
| PUT | `BASE/auth/changepassword` | Admin, Student | Change own password (`currentPassword`, `newPassword`) |

### 4.4 Course Service (3003)

| Method | URL | Role | Description |
|---|---|---|---|
| POST | `BASE/course/addcourse` | Admin | Create a course |
| PUT | `BASE/course/updatecourse/:id` | Admin | Update a course |
| DELETE | `BASE/course/deletecourse/:id` | Admin | Delete course + its enrollments + its lessons (calls Lesson Service) |
| GET | `BASE/course/enrollments?courseId=` | Admin | Monitor enrollments (all or per course) |
| GET | `BASE/course/viewallcourse?level=&category=` | Admin, Student | List courses (students see published only) |
| GET | `BASE/course/searchcourse?keyword=` | Admin, Student | Search by title, description, category, instructor |
| GET | `BASE/course/viewcourse/:id` | Admin, Student | Course details + number of students |
| POST | `BASE/course/enroll/:courseId` | Student | Enroll (duplicate → 409, re-enroll after cancel allowed) |
| GET | `BASE/course/mycourses` | Student | My enrolled courses |
| DELETE | `BASE/course/unenroll/:courseId` | Student | Cancel enrollment (soft delete, status `cancelled`) |
| GET | `/internal/courses/:id` | Internal only | Used by Lesson Service – does course exist? |
| GET | `/internal/enrollments/check` | Internal only | Used by Lesson Service – is student enrolled? |
| PUT | `/internal/enrollments/complete` | Internal only | Used by Lesson Service – mark course completed |

Example body – `POST /course/addcourse`
```json
{ "title": "English Grammar Basics", "description": "Learn tenses, articles and sentence structure",
  "level": "Beginner", "category": "Grammar", "instructor": "Ms. Sophea", "durationWeeks": 6 }
```

### 4.5 Lesson Service (3004)

| Method | URL | Role | Description |
|---|---|---|---|
| POST | `BASE/lesson/addlesson` | Admin | Add a lesson (checks course exists via Course Service) |
| PUT | `BASE/lesson/updatelesson/:id` | Admin | Update a lesson |
| DELETE | `BASE/lesson/deletelesson/:id` | Admin | Delete a lesson + related progress |
| GET | `BASE/lesson/progressreport/:courseId` | Admin | Progress of every student in a course |
| GET | `BASE/lesson/viewlessons/:courseId` | Admin, Student | Lessons of a course, ordered (student must be enrolled) |
| GET | `BASE/lesson/viewlesson/:id` | Admin, Student | One lesson with full content (student must be enrolled) |
| POST | `BASE/lesson/completelesson/:id` | Student | Mark lesson completed, optional `quizScore` 0–100 |
| GET | `BASE/lesson/myprogress/:courseId` | Student | My progress percentage in a course |
| DELETE | `/internal/lessons/bycourse/:courseId` | Internal only | Used by Course Service when a course is deleted |

Example body – `POST /lesson/addlesson`
```json
{ "courseId": "<courseId>", "title": "Present Simple Tense",
  "content": "We use the present simple for habits and facts...", "lessonOrder": 1, "durationMinutes": 40 }
```

**API count: 3 + 3 + 10 + 8 = 24 public APIs** (+ 4 internal service-to-service APIs).

---

## 5. Database Design (MongoDB Atlas)

**Database-per-service pattern:** each business domain owns its own database, so services never read each other's tables directly – they talk through APIs.

| Database | Collection | Owner service | Purpose |
|---|---|---|---|
| `elp_auth` | `users` | Registration + Login | Accounts of admins and students |
| `elp_course` | `courses` | Course | English courses |
| `elp_course` | `enrollments` | Course | Which student is enrolled in which course |
| `elp_lesson` | `lessons` | Lesson | Lessons that belong to a course |
| `elp_lesson` | `progresses` | Lesson | Lessons completed by each student |

### 5.1 `users` (elp_auth) – `models/User.js`

| Field | Type | Rules |
|---|---|---|
| `_id` | ObjectId | auto |
| `name` | String | required, 2–100 chars |
| `email` | String | required, **unique**, lowercase, email format |
| `password` | String | required, **bcrypt hash** (never returned) |
| `role` | String | enum `student`, `admin` – default `student` |
| `phone` | String | required |
| `englishLevel` | String | enum `Beginner`, `Intermediate`, `Advanced` |
| `lastLoginAt` | Date | set by Login Service |
| `createdAt`, `updatedAt` | Date | timestamps |

### 5.2 `courses` (elp_course) – `models/Course.js`

| Field | Type | Rules |
|---|---|---|
| `title` | String | required, max 150 |
| `description` | String | required |
| `level` | String | enum `Beginner`, `Intermediate`, `Advanced` |
| `category` | String | enum `Grammar`, `Vocabulary`, `Speaking`, `Listening`, `Reading`, `Writing`, `IELTS`, `TOEFL`, `Business English` |
| `instructor` | String | default `TBA` |
| `durationWeeks` | Number | min 1 |
| `isPublished` | Boolean | default `true` (students only see published) |
| `createdBy` | ObjectId | admin user id (from JWT) |
| `createdAt`, `updatedAt` | Date | timestamps |

Index: `{ level: 1, category: 1 }`

### 5.3 `enrollments` (elp_course) – `models/Enrollment.js`

| Field | Type | Rules |
|---|---|---|
| `studentId` | ObjectId | required (user id) |
| `studentEmail` | String | required |
| `courseId` | ObjectId → `courses` | required |
| `status` | String | enum `active`, `completed`, `cancelled` |
| `completedAt` | Date | set when all lessons are done |

Index: `{ studentId: 1, courseId: 1 }` **unique** – a student can enroll in a course only once.

### 5.4 `lessons` (elp_lesson) – `models/Lesson.js`

| Field | Type | Rules |
|---|---|---|
| `courseId` | ObjectId | required (checked through Course Service) |
| `title` | String | required |
| `content` | String | required |
| `videoUrl` | String | optional |
| `lessonOrder` | Number | required, ≥ 1 |
| `durationMinutes` | Number | default 30 |
| `createdBy` | ObjectId | admin user id |

Index: `{ courseId: 1, lessonOrder: 1 }` **unique** – no two lessons with the same order in a course.

### 5.5 `progresses` (elp_lesson) – `models/Progress.js`

| Field | Type | Rules |
|---|---|---|
| `studentId` | ObjectId | required |
| `studentEmail` | String | required |
| `courseId` | ObjectId | required |
| `lessonId` | ObjectId → `lessons` | required |
| `quizScore` | Number | 0–100, optional |
| `completedAt` | Date | default now |

Index: `{ studentId: 1, lessonId: 1 }` **unique** – a lesson can be completed once.

### 5.6 Relationship Diagram

```
 elp_auth.users ──(1 : N)──► elp_course.enrollments ◄──(N : 1)── elp_course.courses
       │                                                                  │
       │                                                           (1 : N)│
       │                                                                  ▼
       └──────────(1 : N)──► elp_lesson.progresses ◄──(N : 1)── elp_lesson.lessons
```

---

## 6. Security Design (JWT + RBAC)

| # | Protection | Where |
|---|---|---|
| 1 | Passwords hashed with **bcrypt** (10 salt rounds) | Registration, Login |
| 2 | Admin accounts need a secret `adminKey` – students cannot make themselves admin | Registration |
| 3 | Login checks email + password + role; same message for wrong email or wrong password | Login |
| 4 | **JWT** signed with `JWT_SECRET`, contains `id`, `name`, `email`, `role`, expires in 1h | Login |
| 5 | Gateway verifies every protected request: no token → 401, wrong format → 401, invalid/forged → 401, expired → 401 | `api-gateway/middleware/authMiddleware.js` |
| 6 | **RBAC table** – every route lists the roles allowed; wrong role → 403 | `api-gateway/config/accessRules.js` |
| 7 | **Default deny** – any route not in the table → 404 (so `/internal/...` is never reachable from outside) | Gateway |
| 8 | Gateway removes client-sent `x-user-*` / `x-gateway-key` headers so nobody can fake identity | Gateway |
| 9 | Every service rejects requests without the correct `x-gateway-key` → 403 "Direct access is not allowed" | `middleware/gatewayOnly.js` |
| 10 | Login rate limit (50 attempts / 15 min / IP) | Gateway |
| 11 | Secrets only in `.env` files (git-ignored); `.env.example` committed instead | All |
| 12 | Security Groups: only port 3000 is public; 3003/3004 only accept traffic from EC2-1 | AWS |

### 6.1 HTTP status codes used

| Code | Meaning in this project |
|---|---|
| 200 / 201 | Success / created |
| 400 | Missing field, invalid id, validation failed |
| 401 | No token, invalid token, expired token, wrong email/password |
| 403 | Wrong role, invalid admin key, not enrolled, direct access without gateway |
| 404 | Not found (route, course, lesson, student) |
| 409 | Duplicate (email, enrollment, lesson order, lesson already completed) |
| 503 | A downstream service is unavailable |

---

## 7. Load Balancing Design

- **Tool:** Nginx (same as Class Activity 7) in its own Docker container on EC2-1.
- **Algorithm:** Round Robin (Nginx default).
- **Upstreams:** `course_servers` = EC2-2:3003 + EC2-3:3003, `lesson_servers` = EC2-2:3004 + EC2-3:3004 (private IPs).
- **Failover:** `max_fails=3 fail_timeout=10s` and `proxy_next_upstream error timeout http_502 http_503 http_504` – if one EC2 is down, requests go to the other one automatically.
- **Configuration without editing code:** `nginx/templates/default.conf.template` uses `${COURSE_UPSTREAM_1}` etc., filled from the root `.env` file (`APP1_IP`, `APP2_IP`).
- **Proof in Postman:** every Course/Lesson response contains `"servedBy": "course-service@EC2-2"` or `"...@EC2-3"`, plus headers `X-Served-By` and `X-Upstream-Server`.
- **Shared data:** both instances use the same MongoDB Atlas databases, so it does not matter which instance serves a request (stateless services).

---

## 8. Service-to-Service Communication

| From | To | API | Why |
|---|---|---|---|
| Lesson | Course | `GET /internal/courses/:id` | Before adding a lesson, check the course exists |
| Lesson | Course | `GET /internal/enrollments/check` | Students can only open/complete lessons of enrolled courses |
| Lesson | Course | `PUT /internal/enrollments/complete` | Mark enrollment `completed` after the last lesson |
| Course | Lesson | `DELETE /internal/lessons/bycourse/:id` | Delete lessons + progress when a course is deleted |

Calls use **Axios** (like Order → Payment → Notification in Class Activity 1) with a 5-second timeout and the `x-gateway-key` header.

---

## 9. Containerization (Production-Ready Practices)

| Practice | Implementation |
|---|---|
| Small base image | `node:24-alpine`, `nginx:alpine` |
| Reproducible installs | `npm ci --omit=dev` with `package-lock.json` |
| Non-root container | `USER node` |
| Health checks | `GET /health` (checks MongoDB connection) + Docker `HEALTHCHECK` |
| No secrets in images | `.dockerignore` excludes `.env`, `node_modules` |
| Config by environment | `.env` + Compose `environment:` (12-factor) |
| Auto restart | `restart: unless-stopped` |
| Graceful shutdown | `SIGTERM` handler closes server and DB connection |
| Private networking | Only gateway port published; other services use `expose` |
| Central error handling | `middleware/errorHandler.js` → clean JSON errors, no stack traces |
| Request logging | Gateway logs method, URL, status, time |

---

## 10. Project Folder Structure

```
english-learning-platform/
├── api-gateway/
│   ├── config/accessRules.js          # RBAC table
│   ├── middleware/authMiddleware.js   # JWT verify + role check
│   ├── server.js                      # proxy routing
│   ├── Dockerfile  .dockerignore  .env.example  package.json
├── registration-service/
│   ├── config/dbConnect.js
│   ├── middleware/gatewayOnly.js  errorHandler.js
│   ├── models/User.js
│   ├── routes/registerRoutes.js
│   └── server.js  Dockerfile  .env.example ...
├── login-service/          (same layout, routes/loginRoutes.js)
├── course-service/
│   ├── models/Course.js  Enrollment.js
│   ├── routes/courseRoutes.js  internalRoutes.js
│   ├── services/lessonClient.js        # calls Lesson Service
│   └── middleware/instanceTag.js       # "servedBy" for load balancing proof
├── lesson-service/
│   ├── models/Lesson.js  Progress.js
│   ├── routes/lessonRoutes.js  internalRoutes.js
│   └── services/courseClient.js        # calls Course Service
├── nginx/
│   ├── templates/default.conf.template # load balancer config
│   └── Dockerfile
├── postman/English-Learning-Platform.postman_collection.json
├── docker-compose.yml                  # local: all 8 containers
├── docker-compose.ec2-gateway.yml      # EC2-1
├── docker-compose.ec2-app.yml          # EC2-2 and EC2-3
├── .env.example  .gitignore  README.md
└── docs/
```

---

## 11. Testing Plan

| # | Test | Request | Expected |
|---|---|---|---|
| T1 | Register student | `POST /register/userregister` | 201 + user in MongoDB |
| T2 | Duplicate email | same email again | 409 "Email is already registered" |
| T3 | Admin without key | `role: admin`, wrong `adminKey` | 403 |
| T4 | Login admin / student | `POST /auth/login` | 200 + JWT |
| T5 | **Wrong UID or password** | wrong email or wrong password | 401 "Invalid email or password" |
| T6 | Wrong role at login | student logs in as admin | 403 "Invalid role for this account" |
| T7 | No token | `GET /course/viewallcourse` without token | 401 |
| T8 | **Invalid token** | `Bearer this.is.not.a.valid.token` | 401 "Invalid token" |
| T9 | Expired token | token older than 1h | 401 "Token has expired" |
| T10 | **Unauthorized: student → admin API** | student token on `POST /course/addcourse` | 403 |
| T11 | **Unauthorized: admin → student API** | admin token on `POST /course/enroll/:id` | 403 |
| T12 | Not enrolled | student opens lessons of a course not enrolled | 403 |
| T13 | Direct service access | from EC2-1 terminal: `curl http://<EC2-2 private IP>:3003/course/viewallcourse` (bypassing gateway) | 403 "Direct access is not allowed" |
| T14 | Internal route from outside | `GET BASE/internal/courses/x` | 404 |
| T15 | Load balancing | send `GET /course/viewallcourse` 4× | `servedBy` alternates EC2-2 / EC2-3 |
| T16 | Failover | stop course-service on EC2-3, send again | still 200, always EC2-2 |
| T17 | Cascade delete | delete course | enrollments + lessons deleted |

---

## 12. Submission Document Checklist (matches the assignment)

| Required section | Where it comes from |
|---|---|
| Title of the project | Section 0 of this file |
| Architecture: microservice name, port, URL, API names | Sections 3 and 4 |
| Screenshot 1: collection name and schema code | `models/*.js` + MongoDB Atlas collections (Guide Part 9) |
| Screenshot 2: all API calls via Postman (EC2 public IP) + MongoDB | Postman folders 1–7 + Atlas (Guide Part 8) |
| Screenshot 3: load balancing code | `nginx/templates/default.conf.template`, compose files, `instanceTag.js` (Guide Part 10) |
| Testing: wrong UID/password, invalid token, unauthorized | Postman folder 8 (Guide Part 8) |
| Source – GitHub link | Guide Part 4 |
