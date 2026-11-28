# API Test Data — English Online Learning Platform (Kubernetes)

Run these requests **in order**, from top to bottom. Each step needs the ids and tokens created by the steps before it.

All requests go through the Ingress → API Gateway: `http://elp.soklin.com`.

---

## 0. Postman setup (do this once)

> **Fastest way:** import `postman/ELP-Kubernetes-Final-Tests.postman_collection.json`. It already has every request below (75 in total), in this order, with the bodies, the right token on each request, and the scripts that save tokens and ids. Each request also checks its expected status code (see the **Test Results** tab). Only fill in `adminKey` (and `expiredToken`) in its **Variables** tab. You can skip the rest of this setup section.

Import `postman/English-Learning-Platform.postman_collection.json`. Then open the collection → **Variables** tab and set:

| Variable | Value |
|---|---|
| `baseUrl` | `http://elp.soklin.com` (**no slash at the end**) |
| `adminKey` | the `ADMIN_REGISTER_KEY` from your secret |
| `adminToken`, `studentToken`, `student2Token` | leave empty (filled by login scripts) |
| `courseId`, `courseId2`, `courseId3` | leave empty (filled by add-course scripts) |
| `lessonId`, `lessonId2`, `lessonId3` | leave empty (filled by add-lesson scripts) |

Add the variables that are not in the collection yet (`student2Token`, `courseId2`, `courseId3`, `lessonId2`, `lessonId3`).

**Authorization header** for protected requests: **Authorization** tab → *Bearer Token* → `{{adminToken}}` or `{{studentToken}}`.

**Auto-save scripts:** paste the line shown under "Tests script" into the request's **Tests** tab (in newer Postman: **Scripts → Post-response**). This saves the token or id for later requests, so you never copy and paste ids by hand.

> Tokens expire after **1 hour**. If you get `401 Token has expired. Please login again.`, just send the login request again.

---

## 1. Accounts — Registration Service

### 1.1 Register admin ✅ *(already done)*
`POST {{baseUrl}}/register/userregister` · no token
```json
{
  "name": "Admin Soklinn",
  "email": "admin_soklin@elp.com",
  "password": "admin_soklin",
  "phone": "0111111112",
  "role": "admin",
  "adminKey": "{{adminKey}}"
}
```
Expected: `201 Admin registered successfully`

### 1.2 Register student 1 ✅ *(already done)*
`POST {{baseUrl}}/register/userregister` · no token
```json
{
  "name": "Dara",
  "email": "dara2@gmail.com",
  "password": "pass12345",
  "phone": "0123456789",
  "role": "student"
}
```
Expected: `201 Student registered successfully`

### 1.3 Register student 2 (used later for the delete test)
`POST {{baseUrl}}/register/userregister` · no token
```json
{
  "name": "Lina",
  "email": "lina@gmail.com",
  "password": "lina12345",
  "phone": "0987654321",
  "englishLevel": "Intermediate",
  "role": "student"
}
```
Expected: `201 Student registered successfully`, `englishLevel: "Intermediate"`

### 1.4 Register student 3 (Advanced level, for the filter test)
`POST {{baseUrl}}/register/userregister` · no token
```json
{
  "name": "Sophea",
  "email": "sophea@gmail.com",
  "password": "sophea123",
  "phone": "0975551234",
  "englishLevel": "Advanced",
  "role": "student"
}
```
Expected: `201`

---

## 2. Login Service

### 2.1 Login admin
`POST {{baseUrl}}/auth/login` · no token
```json
{
  "email": "admin_soklin@elp.com",
  "password": "admin_soklin",
  "role": "admin"
}
```
Tests script:
```js
if (pm.response.code === 200) pm.collectionVariables.set("adminToken", pm.response.json().token);
```
Expected: `200 Login successful`, `role: "admin"`, `token: ...`

### 2.2 Login student 1 (Dara)
`POST {{baseUrl}}/auth/login` · no token
```json
{
  "email": "dara2@gmail.com",
  "password": "pass12345",
  "role": "student"
}
```
Tests script:
```js
if (pm.response.code === 200) pm.collectionVariables.set("studentToken", pm.response.json().token);
```

### 2.3 Login student 2 (Lina)
`POST {{baseUrl}}/auth/login` · no token
```json
{
  "email": "lina@gmail.com",
  "password": "lina12345",
  "role": "student"
}
```
Tests script:
```js
if (pm.response.code === 200) pm.collectionVariables.set("student2Token", pm.response.json().token);
```

### 2.4 My profile (admin)
`GET {{baseUrl}}/auth/myprofile` · Bearer `{{adminToken}}`
Expected: `200`, the admin's name, email and role (no password field).

### 2.5 My profile (student)
`GET {{baseUrl}}/auth/myprofile` · Bearer `{{studentToken}}`
Expected: `200`, Dara's profile.

---

## 3. Course Service — Admin creates courses

Allowed values:
- `level`: `Beginner`, `Intermediate`, `Advanced`
- `category`: `Grammar`, `Vocabulary`, `Speaking`, `Listening`, `Reading`, `Writing`, `IELTS`, `TOEFL`, `Business English`

### 3.1 Add course 1 (main test course)
`POST {{baseUrl}}/course/addcourse` · Bearer `{{adminToken}}`
```json
{
  "title": "English Grammar Foundations",
  "description": "Learn the basic tenses, articles and sentence structure for everyday English.",
  "level": "Beginner",
  "category": "Grammar",
  "instructor": "Mr. Sokha",
  "durationWeeks": 6
}
```
Tests script:
```js
if (pm.response.code === 201) pm.collectionVariables.set("courseId", pm.response.json().course._id);
```
Expected: `201 Course created successfully`

### 3.2 Add course 2 (used for the unenroll test)
`POST {{baseUrl}}/course/addcourse` · Bearer `{{adminToken}}`
```json
{
  "title": "IELTS Speaking Band 7 Preparation",
  "description": "Practice all three parts of the IELTS speaking test with model answers and feedback.",
  "level": "Advanced",
  "category": "IELTS",
  "instructor": "Ms. Channary",
  "durationWeeks": 8
}
```
Tests script:
```js
if (pm.response.code === 201) pm.collectionVariables.set("courseId2", pm.response.json().course._id);
```

### 3.3 Add course 3 (used for the delete-course test)
`POST {{baseUrl}}/course/addcourse` · Bearer `{{adminToken}}`
```json
{
  "title": "Business English Emails",
  "description": "Write clear and polite emails for work: requests, follow-ups and complaints.",
  "level": "Intermediate",
  "category": "Business English",
  "instructor": "Mr. Vibol",
  "durationWeeks": 4
}
```
Tests script:
```js
if (pm.response.code === 201) pm.collectionVariables.set("courseId3", pm.response.json().course._id);
```

### 3.4 Update course 1
`PUT {{baseUrl}}/course/updatecourse/{{courseId}}` · Bearer `{{adminToken}}`
```json
{
  "description": "Learn the 12 English tenses, articles and sentence structure with daily practice.",
  "durationWeeks": 8
}
```
Expected: `200`, `durationWeeks: 8`

---

## 4. Lesson Service — Admin adds lessons to course 1

`lessonOrder` must be unique inside a course (1, 2, 3…).

### 4.1 Add lesson 1
`POST {{baseUrl}}/lesson/addlesson` · Bearer `{{adminToken}}`
```json
{
  "courseId": "{{courseId}}",
  "title": "Present Simple Tense",
  "content": "Use the present simple for habits and facts. Example: She works in Phnom Penh. Add -s for he/she/it.",
  "videoUrl": "https://example.com/videos/present-simple",
  "lessonOrder": 1,
  "durationMinutes": 30
}
```
Tests script:
```js
if (pm.response.code === 201) pm.collectionVariables.set("lessonId", pm.response.json().lesson._id);
```
Expected: `201 Lesson added to course "English Grammar Foundations" successfully`

### 4.2 Add lesson 2
`POST {{baseUrl}}/lesson/addlesson` · Bearer `{{adminToken}}`
```json
{
  "courseId": "{{courseId}}",
  "title": "Past Simple Tense",
  "content": "Use the past simple for finished actions. Regular verbs add -ed: work -> worked. Irregular: go -> went.",
  "lessonOrder": 2,
  "durationMinutes": 35
}
```
Tests script:
```js
if (pm.response.code === 201) pm.collectionVariables.set("lessonId2", pm.response.json().lesson._id);
```

### 4.3 Add lesson 3
`POST {{baseUrl}}/lesson/addlesson` · Bearer `{{adminToken}}`
```json
{
  "courseId": "{{courseId}}",
  "title": "Articles: a, an, the",
  "content": "Use a/an for one thing that is not specific, and the for a specific thing. Example: I saw a dog. The dog was big.",
  "lessonOrder": 3,
  "durationMinutes": 25
}
```
Tests script:
```js
if (pm.response.code === 201) pm.collectionVariables.set("lessonId3", pm.response.json().lesson._id);
```

### 4.4 Add a lesson to course 3 (so the delete test also removes lessons)
`POST {{baseUrl}}/lesson/addlesson` · Bearer `{{adminToken}}`
```json
{
  "courseId": "{{courseId3}}",
  "title": "Opening and Closing an Email",
  "content": "Start with Dear Mr./Ms. + surname. End with Kind regards or Best regards.",
  "lessonOrder": 1,
  "durationMinutes": 20
}
```

### 4.5 Update lesson 1
`PUT {{baseUrl}}/lesson/updatelesson/{{lessonId}}` · Bearer `{{adminToken}}`
```json
{
  "durationMinutes": 40,
  "content": "Use the present simple for habits, facts and timetables. Example: The train leaves at 8. Add -s/-es for he/she/it."
}
```
Expected: `200`, `durationMinutes: 40`

---

## 5. Course Service — Student browses and enrolls

| # | Request | Token | Expected |
|---|---|---|---|
| 5.1 | `GET {{baseUrl}}/course/viewallcourse` | student | `200`, 3 courses |
| 5.2 | `GET {{baseUrl}}/course/viewallcourse?level=Beginner` | student | only the Grammar course |
| 5.3 | `GET {{baseUrl}}/course/viewallcourse?category=IELTS` | student | only the IELTS course |
| 5.4 | `GET {{baseUrl}}/course/searchcourse?keyword=grammar` | student | the Grammar course |
| 5.5 | `GET {{baseUrl}}/course/searchcourse?keyword=email` | student | the Business English course |
| 5.6 | `GET {{baseUrl}}/course/viewcourse/{{courseId}}` | student | `200`, course 1 details |
| 5.7 | `POST {{baseUrl}}/course/enroll/{{courseId}}` | student | `201`, enrolled in course 1 |
| 5.8 | `POST {{baseUrl}}/course/enroll/{{courseId2}}` | student | `201`, enrolled in course 2 |
| 5.9 | `POST {{baseUrl}}/course/enroll/{{courseId}}` | student**2** (Lina) | `201` (so the admin report shows 2 students) |
| 5.10 | `GET {{baseUrl}}/course/mycourses` | student | `200`, courses 1 and 2 |

No body is needed for these requests.

---

## 6. Lesson Service — Student learns

| # | Request | Token | Body | Expected |
|---|---|---|---|---|
| 6.1 | `GET {{baseUrl}}/lesson/viewlessons/{{courseId}}` | student | — | `200`, 3 lessons, each `completed: false` |
| 6.2 | `GET {{baseUrl}}/lesson/viewlesson/{{lessonId}}` | student | — | `200`, full lesson content |
| 6.3 | `POST {{baseUrl}}/lesson/completelesson/{{lessonId}}` | student | `{ "quizScore": 85 }` | `201`, progress 1/3 |
| 6.4 | `POST {{baseUrl}}/lesson/completelesson/{{lessonId2}}` | student | `{ "quizScore": 92 }` | `201`, progress 2/3 |
| 6.5 | `GET {{baseUrl}}/lesson/myprogress/{{courseId}}` | student | — | `200`, 2 of 3 lessons, ~67% |
| 6.6 | `POST {{baseUrl}}/lesson/completelesson/{{lessonId3}}` | student | `{ "quizScore": 78 }` | `201`, 3/3, `isCourseCompleted: true` |
| 6.7 | `GET {{baseUrl}}/course/mycourses` | student | — | course 1 now has `status: "completed"` |
| 6.8 | `POST {{baseUrl}}/lesson/completelesson/{{lessonId}}` | student**2** (Lina) | `{ "quizScore": 70 }` | `201`, Lina 1/3 |

Step 6.6 also shows the Lesson Service calling the Course Service **inside the cluster** (`http://course-service:3003`) to mark the enrollment as completed.

---

## 7. Admin monitoring

| # | Request | Token | Expected |
|---|---|---|---|
| 7.1 | `GET {{baseUrl}}/register/viewallstudents` | admin | `200`, Dara, Lina, Sophea (no passwords) |
| 7.2 | `GET {{baseUrl}}/register/viewallstudents?englishLevel=Advanced` | admin | only Sophea |
| 7.3 | `GET {{baseUrl}}/course/enrollments` | admin | all enrollments |
| 7.4 | `GET {{baseUrl}}/course/enrollments?courseId={{courseId}}` | admin | Dara (completed) and Lina (active) |
| 7.5 | `GET {{baseUrl}}/course/enrollments?status=completed` | admin | only Dara's course 1 |
| 7.6 | `GET {{baseUrl}}/lesson/progressreport/{{courseId}}` | admin | Dara 3/3, Lina 1/3, with quiz scores |

---

## 8. Security tests (screenshot each one — these prove the gateway works)

| # | Request | Token | Body | Expected | What it proves |
|---|---|---|---|---|---|
| 8.1 | `GET {{baseUrl}}/course/viewallcourse` | **none** | — | `401 Access denied. No token provided.` | JWT required |
| 8.2 | `GET {{baseUrl}}/course/viewallcourse` | Bearer `abc.def.ghi` | — | `401 Invalid token` | fake token rejected |
| 8.3 | `POST {{baseUrl}}/course/addcourse` | student | course 1 body | `403 Access forbidden. This API is only for role: admin` | student cannot do admin work (RBAC) |
| 8.4 | `GET {{baseUrl}}/register/viewallstudents` | student | — | `403` | RBAC |
| 8.5 | `POST {{baseUrl}}/course/enroll/{{courseId}}` | admin | — | `403` | only students enroll |
| 8.6 | `POST {{baseUrl}}/register/userregister` | none | admin body with `"adminKey": "wrongkey"` and a new email | `403 Invalid admin registration key` | nobody can make themselves admin |
| 8.7 | `POST {{baseUrl}}/register/userregister` | none | Dara's body again | `409 Email is already registered` | duplicate email |
| 8.8 | `POST {{baseUrl}}/register/userregister` | none | `{ "name": "X", "email": "x@gmail.com", "password": "123", "phone": "011" }` | `400 Password must be at least 6 characters` | validation |
| 8.9 | `POST {{baseUrl}}/auth/login` | none | Dara with `"password": "wrongpass"` | `401 Invalid email or password` | wrong password |
| 8.10 | `POST {{baseUrl}}/auth/login` | none | Dara with `"role": "admin"` | `403 Invalid role for this account` | role check |
| 8.11 | `POST {{baseUrl}}/course/enroll/{{courseId}}` | student | — | `409 You are already enrolled in this course` | duplicate enroll |
| 8.12 | `POST {{baseUrl}}/lesson/completelesson/{{lessonId}}` | student | — | `409 You already completed this lesson` | duplicate progress |
| 8.13 | `GET {{baseUrl}}/lesson/viewlessons/{{courseId3}}` | student | — | `403 You must enroll in this course...` | enrollment check |
| 8.14 | `GET {{baseUrl}}/course/doesnotexist` | admin | — | `404 Route not found on API Gateway` | default deny |
| 8.15 | `GET {{baseUrl}}/internal/anything` | admin | — | `404` from NGINX | no Ingress path |

The JSON bodies for 8.9 and 8.10:
```json
{ "email": "dara2@gmail.com", "password": "wrongpass", "role": "student" }
```
```json
{ "email": "dara2@gmail.com", "password": "pass12345", "role": "admin" }
```

---

## 9. Load balancing (Kubernetes Service across 2 replicas)

Send each request **5–6 times** and watch the `servedBy` field change between the two pods:

| Request | Token | `servedBy` alternates between |
|---|---|---|
| `GET {{baseUrl}}/course/viewallcourse` | student | `course-deployment-xxxxx-aaaaa` / `course-deployment-xxxxx-bbbbb` |
| `GET {{baseUrl}}/lesson/viewlessons/{{courseId}}` | student | `lesson-deployment-xxxxx-ccccc` / `lesson-deployment-xxxxx-ddddd` |

Then open `http://elp.soklin.com/logs/` and show that both pods wrote their own log file into the shared volume.

---

## 10. Update and delete — run LAST

| # | Request | Token | Body | Expected |
|---|---|---|---|---|
| 10.1 | `PUT {{baseUrl}}/auth/changepassword` | student2 (Lina) | `{ "currentPassword": "lina12345", "newPassword": "lina67890" }` | `200` |
| 10.2 | `POST {{baseUrl}}/auth/login` | none | Lina with `"password": "lina12345"` | `401` (old password no longer works) |
| 10.3 | `POST {{baseUrl}}/auth/login` | none | Lina with `"password": "lina67890"` | `200` |
| 10.4 | `DELETE {{baseUrl}}/course/unenroll/{{courseId2}}` | student | — | `200`, Dara leaves course 2 |
| 10.5 | `DELETE {{baseUrl}}/lesson/deletelesson/{{lessonId3}}` | admin | — | `200` |
| 10.6 | `DELETE {{baseUrl}}/course/deletecourse/{{courseId3}}` | admin | — | `200`, also shows `deletedLessons: 1` |
| 10.7 | `DELETE {{baseUrl}}/register/deletestudent?email=lina@gmail.com` | admin | — | `200` |
| 10.8 | `GET {{baseUrl}}/register/viewallstudents` | admin | — | Lina is gone |

Step 10.6 shows service-to-service calls: deleting a course in the Course Service also tells the Lesson Service to delete that course's lessons.

> **To run the whole test again from scratch:** delete the test courses, lessons and students in MongoDB Atlas (or use new emails and titles). The admin and Dara accounts can stay.

---

## Summary of test data

| Type | Data |
|---|---|
| Admin | `admin_soklin@elp.com` / `admin_soklin` |
| Students | `dara2@gmail.com` / `pass12345` (Beginner), `lina@gmail.com` / `lina12345` (Intermediate), `sophea@gmail.com` / `sophea123` (Advanced) |
| Courses | Grammar Foundations (Beginner, 3 lessons), IELTS Speaking (Advanced), Business English Emails (Intermediate, 1 lesson) |
| Coverage | All 24 gateway routes + 15 security tests + load balancing + shared volume logs |

These are **test accounts only**. Do not reuse these passwords anywhere real.

---

## Screenshot checklist (for the report's Postman section)

### How to take each Postman screenshot

Every screenshot should show these 5 things, so the marker can see the request really went through the gateway:

1. **Method + full URL**: hover over `{{baseUrl}}` or use the console, so `http://elp.soklin.com/...` is visible. Easiest: write the real URL instead of `{{baseUrl}}` for the screenshot requests, or open the **Postman Console** (bottom left) and include it.
2. **Authorization tab**: which token was used (admin / student / none / fake). For a body request, take the screenshot on the **Body** tab and name the token in the request name, e.g. `3.1 Add course (admin token)`.
3. **Request body** (for POST / PUT).
4. **Status code + time** (top right of the response, e.g. `201 Created  512 ms`).
5. **Response body**.

Tips:
- Make the Postman window **full screen** and drag the divider so the request and response both fit.
- Windows: **Win + Shift + S** → rectangle → paste into Paint / Word, or save with the file name below.
- Save into a folder like `screenshots/postman/` with the names below, so they stay in order.
- For "create" requests, also take a screenshot of the **MongoDB Atlas** document (Atlas → Browse Collections) for at least: 1 user, 1 course, 1 lesson, 1 enrollment, 1 progress.

### A. Normal API calls (one screenshot each)

| ✔ | File name | Request | Token |
|---|---|---|---|
| ☐ | `01-register-admin.png` | 1.1 Register admin | none |
| ☐ | `02-register-student.png` | 1.2 Register Dara | none |
| ☐ | `03-register-student2.png` | 1.3 Register Lina | none |
| ☐ | `04-login-admin.png` | 2.1 Login admin (shows token) | none |
| ☐ | `05-login-student.png` | 2.2 Login Dara | none |
| ☐ | `06-myprofile.png` | 2.4 / 2.5 My profile | admin or student |
| ☐ | `07-add-course.png` | 3.1 Add course 1 | admin |
| ☐ | `08-update-course.png` | 3.4 Update course | admin |
| ☐ | `09-add-lesson.png` | 4.1 Add lesson 1 | admin |
| ☐ | `10-update-lesson.png` | 4.5 Update lesson | admin |
| ☐ | `11-view-all-courses.png` | 5.1 View all courses | student |
| ☐ | `12-filter-courses.png` | 5.2 Filter by level | student |
| ☐ | `13-search-course.png` | 5.4 Search "grammar" | student |
| ☐ | `14-view-course.png` | 5.6 View one course | student |
| ☐ | `15-enroll.png` | 5.7 Enroll | student |
| ☐ | `16-my-courses.png` | 5.10 My courses | student |
| ☐ | `17-view-lessons.png` | 6.1 View lessons of course | student |
| ☐ | `18-view-lesson.png` | 6.2 View one lesson | student |
| ☐ | `19-complete-lesson.png` | 6.3 Complete lesson (quizScore) | student |
| ☐ | `20-my-progress.png` | 6.5 My progress | student |
| ☐ | `21-course-completed.png` | 6.6 Complete last lesson → `isCourseCompleted: true` | student |
| ☐ | `22-view-all-students.png` | 7.1 View all students | admin |
| ☐ | `23-enrollments.png` | 7.4 Enrollments of a course | admin |
| ☐ | `24-progress-report.png` | 7.6 Progress report | admin |
| ☐ | `25-change-password.png` | 10.1 Change password | student2 |
| ☐ | `26-unenroll.png` | 10.4 Unenroll | student |
| ☐ | `27-delete-lesson.png` | 10.5 Delete lesson | admin |
| ☐ | `28-delete-course.png` | 10.6 Delete course (`deletedLessons: 1`) | admin |
| ☐ | `29-delete-student.png` | 10.7 Delete student | admin |

### B. Error / security tests (one screenshot each)

| ✔ | File name | Test | Expected status |
|---|---|---|---|
| ☐ | `30-no-token.png` | 8.1 No token | 401 |
| ☐ | `31-fake-token.png` | 8.2 Fake token `abc.def.ghi` | 401 |
| ☐ | `32-expired-token.png` | Old token from yesterday (save one!) | 401 `Token has expired` |
| ☐ | `33-student-add-course.png` | 8.3 Student calls admin API | 403 |
| ☐ | `34-student-view-students.png` | 8.4 Student views all students | 403 |
| ☐ | `35-admin-enroll.png` | 8.5 Admin tries to enroll | 403 |
| ☐ | `36-wrong-admin-key.png` | 8.6 Wrong admin key | 403 |
| ☐ | `37-duplicate-email.png` | 8.7 Register same email again | 409 |
| ☐ | `38-short-password.png` | 8.8 Password too short | 400 |
| ☐ | `39-wrong-password.png` | 8.9 Login with wrong password | 401 |
| ☐ | `40-wrong-role.png` | 8.10 Login with wrong role | 403 |
| ☐ | `41-missing-fields.png` | Login with only `{ "email": "dara2@gmail.com" }` | 400 |
| ☐ | `42-duplicate-enroll.png` | 8.11 Enroll twice | 409 |
| ☐ | `43-duplicate-complete.png` | 8.12 Complete lesson twice | 409 |
| ☐ | `44-not-enrolled.png` | 8.13 View lessons without enrolling | 403 |
| ☐ | `45-unknown-route.png` | 8.14 Unknown gateway route | 404 |
| ☐ | `46-no-ingress-path.png` | 8.15 Path not in Ingress | 404 |
| ☐ | `47-old-password.png` | 10.2 Login with old password after change | 401 |

### C. Kubernetes proof (one screenshot each)

| ✔ | File name | What |
|---|---|---|
| ☐ | `50-load-balance-course.png` | 2 responses of `viewallcourse` side by side, with different `servedBy` |
| ☐ | `51-load-balance-lesson.png` | same for `viewlessons` |
| ☐ | `52-logs-folder.png` | browser: `http://elp.soklin.com/logs/` (list of pod log files) |
| ☐ | `53-logs-all-services.png` | browser: `http://elp.soklin.com/logs/all-services.log` (your Postman calls, incl. the 401/403 lines) |
| ☐ | `54-direct-service-403.png` | `kubectl exec` call to `course-service:3003` without the gateway key → 403 (guide Step 10) |

Screenshot 53 is a nice extra: the log shows every Postman call above **with its status code**, written by different pods into the same Kubernetes Volume.
