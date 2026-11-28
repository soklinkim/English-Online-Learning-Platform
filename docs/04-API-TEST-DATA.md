# API Test Data — English Online Learning Platform (Kubernetes)

Run these requests **in order**, from top to bottom. Each step needs the ids and tokens created by the steps before it.

All requests go through the Ingress → API Gateway: `http://elp.soklin.com`.

---

## 0. Postman setup (do this once)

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
