# Step-by-Step Implementation Guide

### English Online Learning Platform – from laptop to 3 EC2 instances

This guide follows the same order as the class activities:

| Part | What you do | Same idea as |
|---|---|---|
| 1 | Prepare tools, MongoDB Atlas and secrets | Activity 3 |
| 2 | Create the 5 microservice folders and install libraries | Activity 1, 3 |
| 3 | Run and test everything on localhost **without Docker** | Activity 1, Project 01 |
| 4 | Push the code to GitHub | Activity 2 |
| 5 | Run everything on localhost **with Docker Compose + Nginx** | Activity 4, 6, 7 |
| 6 | Create 3 EC2 instances and install Docker | Activity 2, 7, Project 02 |
| 7 | Deploy the services to EC2 | Activity 6, 7, Project 02 |
| 8 | Test all APIs with Postman using the EC2 public IP | Project 02 |
| 9 | MongoDB screenshots (collections + schema code) | Activity 3 |
| 10 | Load balancing demonstration | Activity 7 |
| 11 | Write the submission document | – |

> 📸 **= take a screenshot here.** Make each screenshot readable: zoom Postman to 110–125 % (`Ctrl` + `+`), make the terminal font bigger, and show the **URL, request body, status code and response** in one screenshot. Small or unreadable screenshots lose marks and there is no redo.

---

## Part 1 – Preparation

### Task 1.1 – Install tools on your laptop

| Tool | Check command |
|---|---|
| Node.js 20 or newer (24 recommended) | `node -v` |
| npm | `npm -v` |
| Git | `git --version` |
| Docker Desktop (must be **running**) | `docker --version` and `docker compose version` |
| Postman | – |
| VS Code | – |

### Task 1.2 – Prepare MongoDB Atlas

1. Log in to MongoDB Atlas and open your cluster (`Cluster0`).
2. **Database Access → Add New Database User**. Create a **new** user for this project, e.g. `elp_user`, with a strong password (letters + numbers only is easiest – special characters like `@ : / ?` must be URL-encoded in the connection string).
   > ⚠️ Your old repository `Role-Based-User-Management-System` is public and contains a MongoDB username and password in `dbConnect.js` and `.env`. Delete that old database user in Atlas (or change its password). In this project the connection string lives **only** in `.env`, which is never pushed to GitHub.
3. **Network Access → Add IP Address → Allow access from anywhere (`0.0.0.0/0`)**. EC2 public IPs change every time you stop/start an instance, so this avoids connection errors on demo day.
4. **Database → Connect → Drivers** and copy the connection string. It looks like:
   ```
   mongodb+srv://elp_user:<password>@cluster0.xxxxx.mongodb.net/?appName=Cluster0
   ```
5. You will use **3 database names** in the same cluster (Atlas creates them automatically on the first insert):

   | Service | Connection string (add the DB name before `?`) |
   |---|---|
   | Registration + Login | `mongodb+srv://elp_user:<password>@cluster0.xxxxx.mongodb.net/elp_auth?appName=Cluster0` |
   | Course | `.../elp_course?appName=Cluster0` |
   | Lesson | `.../elp_lesson?appName=Cluster0` |

### Task 1.3 – Generate your secrets

Run this 2 times in a terminal and keep both values in a notepad:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

| Name | Value | Used in |
|---|---|---|
| `JWT_SECRET` | 1st random value | api-gateway, login-service (**must be identical**) |
| `GATEWAY_SECRET` | 2nd random value | **all 5 services** (must be identical) |
| `ADMIN_REGISTER_KEY` | any word you choose, e.g. `ELP-Admin-2026` | registration-service |

---

## Part 2 – Create the Project and the 5 Microservices

### Task 2.1 – Create the main project folder and the service folders

```bash
mkdir english-learning-platform
cd english-learning-platform
mkdir api-gateway registration-service login-service course-service lesson-service nginx postman docs
```

📸 Folder structure in VS Code.

### Task 2.2 – Convert each microservice folder into a Node.js project and install libraries

```bash
# API Gateway
cd api-gateway
npm init -y
npm install express dotenv jsonwebtoken http-proxy-middleware express-rate-limit
npm install -D nodemon
cd ..

# Registration Service
cd registration-service
npm init -y
npm install express mongoose dotenv bcryptjs
npm install -D nodemon
cd ..

# Login Service
cd login-service
npm init -y
npm install express mongoose dotenv bcryptjs jsonwebtoken
npm install -D nodemon
cd ..

# Course Service
cd course-service
npm init -y
npm install express mongoose dotenv axios
npm install -D nodemon
cd ..

# Lesson Service
cd lesson-service
npm init -y
npm install express mongoose dotenv axios
npm install -D nodemon
cd ..
```

In every `package.json`, set `"main": "server.js"` and add these scripts:

```json
"scripts": {
  "start": "node server.js",
  "dev": "nodemon server.js"
}
```

📸 One screenshot of the libraries installed (`package.json` dependencies) for each service.

### Task 2.3 – Add the source code

Copy the files from the provided source code into each folder. Build them in this order so you understand how the pieces connect:

| Order | File(s) | What it does |
|---|---|---|
| 1 | `*/config/dbConnect.js` | Connects to MongoDB using `MONGO_URI` from `.env` (same as Activity 3, but without the hard-coded password) |
| 2 | `registration-service/models/User.js`, `login-service/models/User.js` | User schema (same file in both services) |
| 3 | `course-service/models/Course.js`, `Enrollment.js` | Course + enrollment schemas |
| 4 | `lesson-service/models/Lesson.js`, `Progress.js` | Lesson + progress schemas |
| 5 | `*/middleware/errorHandler.js` | Turns errors into clean JSON (400 / 404 / 409 / 500) |
| 6 | `*/middleware/gatewayOnly.js` | Rejects requests that did not come through the gateway |
| 7 | `course-service/middleware/instanceTag.js`, same in lesson | Adds `servedBy` to responses (load-balancing proof) |
| 8 | `registration-service/routes/registerRoutes.js` | Register, view all students, delete student |
| 9 | `login-service/routes/loginRoutes.js` | Login + JWT, my profile, change password |
| 10 | `course-service/routes/courseRoutes.js`, `internalRoutes.js`, `services/lessonClient.js` | Course + enrollment APIs, internal APIs, call to Lesson Service |
| 11 | `lesson-service/routes/lessonRoutes.js`, `internalRoutes.js`, `services/courseClient.js` | Lesson + progress APIs, call to Course Service |
| 12 | `*/server.js` | Starts each service |
| 13 | `api-gateway/config/accessRules.js` | **RBAC table**: which role can call which API |
| 14 | `api-gateway/middleware/authMiddleware.js` | JWT verification + role check |
| 15 | `api-gateway/server.js` | Routes `/register`, `/auth`, `/course`, `/lesson` to the services |

📸 Code screenshots needed later for the document: each `models/*.js` file, `accessRules.js`, `authMiddleware.js`, `api-gateway/server.js`.

### Task 2.4 – Create the `.env` files

In **each** of the 5 service folders, copy `.env.example` to `.env`:

```bash
# Windows (Command Prompt)
copy .env.example .env
# macOS / Linux / Git Bash
cp .env.example .env
```

Then fill in the values from Part 1:

| Service | Values to change |
|---|---|
| api-gateway/.env | `JWT_SECRET`, `GATEWAY_SECRET` (keep `localhost` URLs for now) |
| registration-service/.env | `MONGO_URI` (…/`elp_auth`), `GATEWAY_SECRET`, `ADMIN_REGISTER_KEY` |
| login-service/.env | `MONGO_URI` (…/`elp_auth`), `JWT_SECRET`, `GATEWAY_SECRET` |
| course-service/.env | `MONGO_URI` (…/`elp_course`), `GATEWAY_SECRET` |
| lesson-service/.env | `MONGO_URI` (…/`elp_lesson`), `GATEWAY_SECRET` |

> The same `GATEWAY_SECRET` must be in all 5 files, and the same `JWT_SECRET` in api-gateway and login-service. Most "Invalid token" or "Direct access is not allowed" errors come from a typo here.

---

## Part 3 – Run and Test on Localhost (without Docker)

### Task 3.1 – Start the 5 services (5 terminals)

```bash
cd registration-service && npm run dev
cd login-service        && npm run dev
cd course-service       && npm run dev
cd lesson-service       && npm run dev
cd api-gateway          && npm run dev
```

Each service must print `Pinged your deployment. You successfully connected to MongoDB!` and `... running on port 300X`.

📸 5 terminal screenshots (one per service).

> Without Docker there is only one Course and one Lesson instance, so the gateway talks to them directly (`localhost:3003`, `localhost:3004`). Load balancing comes in Part 5.

### Task 3.2 – Import the Postman collection

1. Postman → **Import** → choose `postman/English-Learning-Platform.postman_collection.json`.
2. Click the collection name → **Variables** tab:
   - `baseUrl` = `http://localhost:3000`
   - `adminKey` = your `ADMIN_REGISTER_KEY`
3. **Save** (`Ctrl + S`).

The login requests save `adminToken` and `studentToken` automatically, "Add Course" saves `courseId`, and "Add Lesson 1" saves `lessonId`, so later requests just work.

### Task 3.3 – Run the requests in order

Open each folder and click **Send** on each request **from top to bottom** (folders 1 → 10). Expected results:

| Folder | Expected |
|---|---|
| 1. Registration | 201, 201, 201 |
| 2. Login | 200 + token, 200 + token, 200 profile |
| 3. Course – Admin | 201, 201, 200 |
| 4. Course – Student | all 200, Enroll = 201 |
| 5. Lesson – Admin | 201, 201, 200 |
| 6. Lesson – Student | 200, 200, 201 (Complete), 200 (progress 50 %) |
| 7. Admin Monitoring | all 200 |
| 8. Security Testing | 401 / 401 / 403 / 409 / 403 / 401 / 401 / 403 / 403 / 403 / 403 / 404 |
| 9. Load Balancing | 200 |
| 10. Update & Delete | all 200 |

> If you want to run the whole flow again from the start, delete the 3 databases in Atlas (`elp_auth`, `elp_course`, `elp_lesson`) first – otherwise the registrations return 409 because the emails already exist.

### Task 3.4 – Test "direct access" is blocked

Call a service directly without the gateway:

```
GET http://localhost:3003/course/viewallcourse
```

Expected: **403** `"Direct access is not allowed. Please use the API Gateway."`

📸 Postman screenshot.

Stop all 5 services (`Ctrl + C`) before Part 5.

---

## Part 4 – Push to GitHub

### Task 4.1 – Check secrets are ignored

The root `.gitignore` already contains `node_modules/` and `.env`. Check **before** pushing:

```bash
git init
git status
```

`git status` must **not** list any `.env` file or `node_modules` folder. Only `.env.example` files should appear.

### Task 4.2 – Create the repository and push

1. GitHub → **New repository** → name: `english-learning-platform` → **Public** → Create.
2. Push:

```bash
git add .
git commit -m "English Online Learning Platform - 5 microservices with JWT RBAC, Docker and Nginx load balancer"
git branch -M main
git remote add origin https://github.com/<your-username>/english-learning-platform.git
git push -u origin main
```

📸 GitHub repository page showing all folders.

---

## Part 5 – Run Locally with Docker Compose + Nginx Load Balancer

`docker-compose.yml` starts **8 containers**: gateway, registration, login, course ×2, lesson ×2, nginx.

### Task 5.1 – Review the Docker files

📸 Code screenshots: one `Dockerfile` (e.g. `course-service/Dockerfile`), `nginx/Dockerfile`, `nginx/templates/default.conf.template`, `docker-compose.yml`.

### Task 5.2 – Build and run

Make sure Docker Desktop is running and all 5 `.env` files exist, then from the project root:

```bash
docker compose up -d --build
docker compose ps
```

📸 Command output + Docker Desktop showing **8 running containers**.

> The compose file overrides the `localhost` URLs from `.env` with container names (e.g. `http://registration-service:3001`, `http://load-balancer:80`), so you do not need to edit `.env`.

### Task 5.3 – Test with Postman

Keep `baseUrl = http://localhost:3000`. Send **"9. Load Balancing → LB Test – View All Courses"** 4 times. `servedBy` changes between `course-service-1` and `course-service-2`.

📸 2 screenshots showing different `servedBy` values.

### Task 5.4 – Logs and stop

```bash
docker compose logs api-gateway
docker compose logs load-balancer
docker compose down
```

📸 `docker compose down` output.

### (Optional) Task 5.5 – Push images to Docker Hub (Activity 4)

```bash
docker login
docker tag elp/course-service:1.0 <dockerhub-username>/elp-course-service:1.0
docker push <dockerhub-username>/elp-course-service:1.0
```

Repeat for the other images if your lecturer wants them on Docker Hub. The EC2 steps below build the images from GitHub instead, so this is not required.

---

## Part 6 – Create 3 EC2 Instances

### Task 6.1 – Create 2 Security Groups

EC2 → **Security Groups → Create security group**

**`elp-gateway-sg`** (for EC2-1)

| Type | Port | Source |
|---|---|---|
| SSH | 22 | My IP |
| Custom TCP | **3000** | Anywhere-IPv4 (`0.0.0.0/0`) |

**`elp-app-sg`** (for EC2-2 and EC2-3)

| Type | Port | Source |
|---|---|---|
| SSH | 22 | My IP |
| Custom TCP | **3003-3004** | Custom → select **`elp-gateway-sg`** |

> This makes the Course and Lesson services reachable **only** from EC2-1 (the load balancer), not from the internet.

📸 Inbound rules of both security groups.

### Task 6.2 – Launch the instances

EC2 → **Launch instances** (do it 3 times, or set "Number of instances" carefully):

| Setting | EC2-1 | EC2-2 | EC2-3 |
|---|---|---|---|
| Name | `elp-gateway-server` | `elp-app-server-1` | `elp-app-server-2` |
| AMI | Ubuntu Server 24.04 LTS | same | same |
| Instance type | t2.micro / t3.micro | same | same |
| Key pair | your key pair | same | same |
| Security group | `elp-gateway-sg` | `elp-app-sg` | `elp-app-sg` |
| Storage | 8–10 GB | same | same |

📸 3 screenshots of the instance details showing **Public IPv4** and **Private IPv4** addresses.

Write them down:

| | Public IP | Private IP |
|---|---|---|
| EC2-1 gateway | ______ | ______ |
| EC2-2 app 1 | ______ | ______ |
| EC2-3 app 2 | ______ | ______ |

### Task 6.3 – Connect and install Docker (on ALL 3 instances)

Connect with **EC2 Instance Connect** (browser) or SSH:

```bash
ssh -i your-key.pem ubuntu@<PUBLIC-IP>
```

Then run on **each** instance:

```bash
# Update and upgrade Ubuntu
sudo apt update && sudo apt upgrade -y

# Check Git
git --version

# Install Docker Engine + Docker Compose plugin
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Run docker without sudo
sudo usermod -aG docker ubuntu
newgrp docker

# Check
docker --version
docker compose version
```

📸 `docker --version` and `docker compose version` on each instance.

### Task 6.4 – Clone the code (on ALL 3 instances)

```bash
git clone https://github.com/<your-username>/english-learning-platform.git
cd english-learning-platform
ls
```

📸 Clone command output on each instance.

---

## Part 7 – Deploy to EC2

Deploy the **app servers first** (EC2-2, EC2-3), then the **gateway server** (EC2-1).

### Task 7.1 – EC2-2: Course + Lesson services

```bash
cd ~/english-learning-platform

# 1. Root .env -> name of this server
echo "SERVER_NAME=EC2-2" > .env

# 2. Service .env files
cp course-service/.env.example course-service/.env
nano course-service/.env        # set MONGO_URI (elp_course) and GATEWAY_SECRET
cp lesson-service/.env.example lesson-service/.env
nano lesson-service/.env        # set MONGO_URI (elp_lesson) and GATEWAY_SECRET

# 3. Build and run
docker compose -f docker-compose.ec2-app.yml up -d --build
docker ps
docker logs course-service
docker logs lesson-service
```

In `nano`: edit, then `Ctrl + O`, `Enter` to save, `Ctrl + X` to exit.

📸 `docker ps` (2 containers **Up / healthy**) + logs showing "connected to MongoDB".

### Task 7.2 – EC2-3: Course + Lesson services

Exactly the same as Task 7.1, but:

```bash
echo "SERVER_NAME=EC2-3" > .env
```

📸 `docker ps` + logs.

### Task 7.3 – EC2-1: Gateway + Registration + Login + Nginx

```bash
cd ~/english-learning-platform

# 1. Root .env -> PRIVATE IPs of EC2-2 and EC2-3 (for Nginx)
nano .env
```

```
APP1_IP=<EC2-2 PRIVATE IP>
APP2_IP=<EC2-3 PRIVATE IP>
```

```bash
# 2. Check EC2-1 can reach both app servers
curl http://<EC2-2 PRIVATE IP>:3003/health
curl http://<EC2-3 PRIVATE IP>:3003/health
# expected: {"servedBy":"course-service@EC2-2","service":"course-service","status":"UP",...}

# 3. Service .env files
cp api-gateway/.env.example api-gateway/.env
nano api-gateway/.env             # JWT_SECRET, GATEWAY_SECRET
cp registration-service/.env.example registration-service/.env
nano registration-service/.env    # MONGO_URI (elp_auth), GATEWAY_SECRET, ADMIN_REGISTER_KEY
cp login-service/.env.example login-service/.env
nano login-service/.env           # MONGO_URI (elp_auth), JWT_SECRET, GATEWAY_SECRET

# 4. Build and run
docker compose -f docker-compose.ec2-gateway.yml up -d --build
docker ps
docker logs api-gateway
```

📸 `curl .../health` output, `docker ps` (4 containers), gateway logs.

### Task 7.4 – Quick check from your laptop browser

Open `http://<EC2-1 PUBLIC IP>:3000` → you should see `"English Online Learning Platform - API Gateway is working"`.

📸 Browser screenshot with the URL.

---

## Part 8 – Test All APIs with Postman (EC2 Public IP)

1. Collection → **Variables** → `baseUrl` = `http://<EC2-1 PUBLIC IP>:3000` → **Save**.
2. Send the requests in folders **1 → 10** in order (same as Task 3.3).
3. After each **write** request (register, add course, enroll, add lesson, complete lesson, delete), also take the **MongoDB Atlas** screenshot of that collection.

### Postman Demo Table (all 44 requests, in demo order)

Use this as your demo script. **Token**: 🔓 none · 🔑A = `{{adminToken}}` · 🔑S = `{{studentToken}}`. All URLs start with `{{baseUrl}}` (`http://<EC2-1 PUBLIC IP>:3000`). Run top → bottom; saved variables (`adminToken`, `studentToken`, `courseId`, `lessonId`) are filled automatically.

**Folder 1 – Registration Service (port 3001)**

| # | Request | Method + Path | Token | Key body fields | Expected | What to say / show |
|---|---|---|---|---|---|---|
| 1 | Register Admin | `POST /register/userregister` | 🔓 | name, email `admin@elp.com`, password, `role: admin`, `adminKey` | **201** | Admin needs the secret admin key |
| 2 | Register Student | `POST /register/userregister` | 🔓 | email `dara@gmail.com`, `englishLevel: Beginner` | **201** | Password is stored hashed (show Atlas `users`) |
| 3 | Register Student 2 | `POST /register/userregister` | 🔓 | email `lina@gmail.com`, `Intermediate` | **201** | Second student, used later for delete |

**Folder 2 – Login Service (port 3002)**

| # | Request | Method + Path | Token | Key body fields | Expected | What to say / show |
|---|---|---|---|---|---|---|
| 4 | Login Admin | `POST /auth/login` | 🔓 | email, password, `role: admin` | **200** + JWT | Test script saves `adminToken` |
| 5 | Login Student | `POST /auth/login` | 🔓 | email, password, `role: student` | **200** + JWT | Saves `studentToken` |
| 6 | My Profile | `GET /auth/myprofile` | 🔑S | – | **200** | Profile has no password field |

**Folder 3 – Course Service, Admin (port 3003)**

| # | Request | Method + Path | Token | Key body fields | Expected | What to say / show |
|---|---|---|---|---|---|---|
| 7 | Add Course | `POST /course/addcourse` | 🔑A | title, description, level, category, instructor, durationWeeks | **201** | Saves `courseId`; show Atlas `courses` |
| 8 | Add Course 2 | `POST /course/addcourse` | 🔑A | IELTS / Advanced | **201** | Gives data for filter + search |
| 9 | Update Course | `PUT /course/updatecourse/{{courseId}}` | 🔑A | durationWeeks, instructor | **200** | Only sent fields change |

**Folder 4 – Course Service, Student**

| # | Request | Method + Path | Token | Key body fields | Expected | What to say / show |
|---|---|---|---|---|---|---|
| 10 | View All Courses | `GET /course/viewallcourse` | 🔑S | – | **200** | Note `servedBy` (EC2-2 or EC2-3) |
| 11 | View Courses by Level | `GET /course/viewallcourse?level=Beginner` | 🔑S | – | **200** | Query filter |
| 12 | Search Course | `GET /course/searchcourse?keyword=grammar` | 🔑S | – | **200** | Keyword search |
| 13 | View One Course | `GET /course/viewcourse/{{courseId}}` | 🔑S | – | **200** | Single course |
| 14 | Enroll in Course | `POST /course/enroll/{{courseId}}` | 🔑S | – | **201** | Show Atlas `enrollments` |
| 15 | My Courses | `GET /course/mycourses` | 🔑S | – | **200** | Shows the enrolled course |

**Folder 5 – Lesson Service, Admin (port 3004)**

| # | Request | Method + Path | Token | Key body fields | Expected | What to say / show |
|---|---|---|---|---|---|---|
| 16 | Add Lesson 1 | `POST /lesson/addlesson` | 🔑A | courseId, title, content, lessonOrder 1, durationMinutes, videoUrl | **201** | Saves `lessonId`; show Atlas `lessons` |
| 17 | Add Lesson 2 | `POST /lesson/addlesson` | 🔑A | lessonOrder 2 | **201** | Needed for 50 % progress |
| 18 | Update Lesson | `PUT /lesson/updatelesson/{{lessonId}}` | 🔑A | durationMinutes 50 | **200** | – |

**Folder 6 – Lesson Service, Student**

| # | Request | Method + Path | Token | Key body fields | Expected | What to say / show |
|---|---|---|---|---|---|---|
| 19 | View Lessons of Course | `GET /lesson/viewlessons/{{courseId}}` | 🔑S | – | **200** | Allowed because the student is enrolled |
| 20 | View One Lesson | `GET /lesson/viewlesson/{{lessonId}}` | 🔑S | – | **200** | – |
| 21 | Complete Lesson | `POST /lesson/completelesson/{{lessonId}}` | 🔑S | `quizScore: 85` | **201** | Show Atlas `progresses` |
| 22 | My Progress | `GET /lesson/myprogress/{{courseId}}` | 🔑S | – | **200** | **50 %** (1 of 2 lessons) |

**Folder 7 – Admin Monitoring**

| # | Request | Method + Path | Token | Key body fields | Expected | What to say / show |
|---|---|---|---|---|---|---|
| 23 | View All Students | `GET /register/viewallstudents` | 🔑A | – | **200** | Served by Registration Service |
| 24 | View All Enrollments | `GET /course/enrollments?courseId={{courseId}}` | 🔑A | – | **200** | Served by Course Service |
| 25 | Student Progress Report | `GET /lesson/progressreport/{{courseId}}` | 🔑A | – | **200** | Served by Lesson Service |

**Folder 8 – Security Testing (the strong part of the demo)**

| # | Request | Method + Path | Token | Expected | Message to point out |
|---|---|---|---|---|---|
| 26 | Wrong Password | `POST /auth/login` | 🔓 | **401** | Invalid email or password |
| 27 | Wrong Email (UID) | `POST /auth/login` | 🔓 | **401** | Same message – does not reveal which part is wrong |
| 28 | Wrong Role at Login | `POST /auth/login` (student as admin) | 🔓 | **403** | Invalid role for this account |
| 29 | Duplicate Email Registration | `POST /register/userregister` | 🔓 | **409** | Email already exists |
| 30 | Register Admin with Wrong Key | `POST /register/userregister` | 🔓 | **403** | Wrong admin key |
| 31 | No Token | `GET /course/viewallcourse` | 🔓 | **401** | Access denied. No token provided. |
| 32 | Invalid Token | `GET /course/viewallcourse` | fake | **401** | Invalid token |
| 33 | Student → Add Course | `POST /course/addcourse` | 🔑S | **403** | Only for role: admin |
| 34 | Student → View All Students | `GET /register/viewallstudents` | 🔑S | **403** | Role-based access control |
| 35 | Admin → Enroll | `POST /course/enroll/{{courseId}}` | 🔑A | **403** | Only for role: student |
| 36 | Admin → My Progress | `GET /lesson/myprogress/{{courseId}}` | 🔑A | **403** | Only for role: student |
| 37 | Unknown Route | `GET /course/doesnotexist` | 🔑A | **404** | Route not found |

**Folder 9 – Load Balancing**

| # | Request | Method + Path | Token | Expected | What to say / show |
|---|---|---|---|---|---|
| 38 | LB Test – View All Courses | `GET /course/viewallcourse` | 🔑S | **200** | **Send 4 times**: `servedBy` alternates `EC2-2` ↔ `EC2-3` |
| 39 | LB Test – View Lessons | `GET /lesson/viewlessons/{{courseId}}` | 🔑S | **200** | **Send 4 times**: same alternation |

**Folder 10 – Update & Delete (run LAST)**

| # | Request | Method + Path | Token | Key body fields | Expected | What to say / show |
|---|---|---|---|---|---|---|
| 40 | Change Password | `PUT /auth/changepassword` | 🔑S | currentPassword, newPassword | **200** | – |
| 41 | Unenroll | `DELETE /course/unenroll/{{courseId}}` | 🔑S | – | **200** | Enrollment status → `cancelled` |
| 42 | Delete Student | `DELETE /register/deletestudent?email=lina@gmail.com` | 🔑A | – | **200** | Student removed from `users` |
| 43 | Delete Lesson | `DELETE /lesson/deletelesson/{{lessonId}}` | 🔑A | – | **200** | – |
| 44 | Delete Course | `DELETE /course/deletecourse/{{courseId}}` | 🔑A | – | **200** | Also removes its lessons + enrollments |

> **Demo tips**
> - Short demo (about 5 minutes): #1–2, #4–5, #7, #14, #16, #21–22, #26, #31, #33, #35, #38 (four times) and #44.
> - Before a fresh demo, drop the 3 Atlas databases (`elp_auth`, `elp_course`, `elp_lesson`), otherwise registration returns 409.
> - Tokens last 1 hour – re-send #4 and #5 if you see "Token has expired".
> - To show failover, stop one app server (Part 10) and re-send #38: it keeps returning 200 from the remaining server.

### Screenshot list for the document

**Registration Service**

| # | Request | Postman 📸 | MongoDB 📸 |
|---|---|---|---|
| 1 | Register Admin | ✅ | `elp_auth.users` |
| 2 | Register Student | ✅ | `elp_auth.users` |
| 3 | View All Students (folder 7) | ✅ | – |
| 4 | Delete Student (folder 10) | ✅ | `users` (student removed) |

**Login Service**

| # | Request | Postman 📸 |
|---|---|---|
| 5 | Login Admin → JWT | ✅ |
| 6 | Login Student → JWT | ✅ |
| 7 | My Profile | ✅ |
| 8 | Change Password (folder 10) | ✅ |

**Course Service**

| # | Request | Postman 📸 | MongoDB 📸 |
|---|---|---|---|
| 9 | Add Course | ✅ | `elp_course.courses` |
| 10 | Update Course | ✅ | `courses` |
| 11 | View All Courses / by Level | ✅ | – |
| 12 | Search Course | ✅ | – |
| 13 | View One Course | ✅ | – |
| 14 | Enroll in Course | ✅ | `elp_course.enrollments` |
| 15 | My Courses | ✅ | – |
| 16 | View All Enrollments (Admin) | ✅ | – |
| 17 | Unenroll | ✅ | `enrollments` (status `cancelled`) |
| 18 | Delete Course | ✅ | `courses`, `lessons` (removed) |

**Lesson Service**

| # | Request | Postman 📸 | MongoDB 📸 |
|---|---|---|---|
| 19 | Add Lesson 1 and 2 | ✅ | `elp_lesson.lessons` |
| 20 | Update Lesson | ✅ | – |
| 21 | View Lessons of Course | ✅ | – |
| 22 | View One Lesson | ✅ | – |
| 23 | Complete Lesson | ✅ | `elp_lesson.progresses` |
| 24 | My Progress | ✅ | – |
| 25 | Student Progress Report (Admin) | ✅ | – |
| 26 | Delete Lesson | ✅ | – |

**Testing (folder 8)**

| # | Test | Expected |
|---|---|---|
| 27 | Wrong Password | 401 "Invalid email or password" |
| 28 | Wrong Email (UID) | 401 "Invalid email or password" |
| 29 | Wrong Role at Login | 403 "Invalid role for this account" |
| 30 | Duplicate Email Registration | 409 |
| 31 | Register Admin with Wrong Key | 403 |
| 32 | No Token | 401 "Access denied. No token provided." |
| 33 | Invalid Token | 401 "Invalid token" |
| 34 | Student Token → Add Course | 403 "only for role: admin" |
| 35 | Student Token → View All Students | 403 |
| 36 | Admin Token → Enroll | 403 "only for role: student" |
| 37 | Admin Token → My Progress | 403 |
| 38 | Unknown Route | 404 |

**Extra tests (good for "Anything you want to do")**

| # | Test | How | Expected |
|---|---|---|---|
| 39 | Student not enrolled opens lessons | Register + login a new student, call View Lessons | 403 "You must enroll..." |
| 40 | Bypass the gateway | On **EC2-1** terminal: `curl http://<EC2-2 PRIVATE IP>:3003/course/viewallcourse` | 403 "Direct access is not allowed" |
| 41 | Internal API from outside | `GET {{baseUrl}}/internal/courses/123` with admin token | 404 |
| 42 | Expired token | Use a token older than 1 hour | 401 "Token has expired" |

> JWT tokens expire after **1 hour**. If you start getting "Token has expired", just send the two login requests again.

---

## Part 9 – Collection Name and Schema Code Screenshots

📸 For each collection, put the **schema code** and the **Atlas collection** side by side (or one after another):

| Database | Collection | Schema file |
|---|---|---|
| `elp_auth` | `users` | `registration-service/models/User.js` |
| `elp_course` | `courses` | `course-service/models/Course.js` |
| `elp_course` | `enrollments` | `course-service/models/Enrollment.js` |
| `elp_lesson` | `lessons` | `lesson-service/models/Lesson.js` |
| `elp_lesson` | `progresses` | `lesson-service/models/Progress.js` |

In Atlas: **Browse Collections** → select the database → the collection list is on the left.

---

## Part 10 – Load Balancing Demonstration

### Task 10.1 – Code screenshots

📸
1. `nginx/templates/default.conf.template` (upstream blocks + `proxy_pass`)
2. `docker-compose.ec2-gateway.yml` (the `load-balancer` service with `COURSE_UPSTREAM_1/2`)
3. `api-gateway/server.js` lines that send `/course` and `/lesson` to `COURSE_SERVICE` / `LESSON_SERVICE` (= the load balancer)
4. `course-service/middleware/instanceTag.js` (adds `servedBy`)

### Task 10.2 – Show requests going to different EC2 instances

In Postman send **"9. Load Balancing → LB Test – View All Courses"** 4 times.

📸 At least 2 screenshots: one with `"servedBy": "course-service@EC2-2"` and one with `"servedBy": "course-service@EC2-3"`. Also open the **Headers** tab of the response to show `X-Served-By` and `X-Upstream-Server` (the private IP of the EC2 that answered).

Repeat with **"LB Test – View Lessons"** → `lesson-service@EC2-2` / `lesson-service@EC2-3`.

### Task 10.3 – Failover (one server down)

On **EC2-3**:

```bash
docker stop course-service
```

Send "LB Test – View All Courses" 4 times → every response is `servedBy: course-service@EC2-2` and still **200**.

📸 `docker stop` command + Postman response.

Start it again:

```bash
docker start course-service
```

After ~10 seconds the responses alternate again.

📸 Postman showing `@EC2-3` again.

---

## Part 11 – Write the Submission Document

Use `docs/01-PROJECT-REQUIREMENTS-AND-ARCHITECTURE.md` as the text and add your screenshots in this order:

1. **Title** – "English Online Learning Platform: Role-Based Microservices with JWT, API Gateway, Docker and Nginx Load Balancing on AWS EC2"
2. **Architecture** – diagram (section 3), EC2 plan with your real IPs, microservice table with name, port, URL and API names (section 4)
3. **Screenshot 1 – Collection name and schema code** (Part 9)
4. **Screenshot 2 – All API calls in Postman with EC2 public IP + MongoDB** (Part 8, #1–26)
5. **Screenshot 3 – Load balancing code and demonstration** (Part 10)
6. **Testing** – wrong UID/password, invalid token, unauthorized role, plus extra tests (Part 8, #27–42)
7. **Source** – GitHub link

Caption every screenshot, e.g. *"Figure 12 – Student token calling admin API Add Course returns 403 Forbidden"*.

---

## After the Demo

Stop (or terminate) the 3 EC2 instances to save credits. When you **start** them again:

- **Public IPs change** → update `baseUrl` in Postman.
- **Private IPs stay the same** → no change needed in the root `.env` on EC2-1.
- Containers restart automatically (`restart: unless-stopped`). If not: `docker compose -f <file> up -d`.

---

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `MongoDB connection error` / service exits | Wrong `MONGO_URI`, password has special characters, or Atlas Network Access | Check the string, URL-encode special characters, allow `0.0.0.0/0` |
| `Invalid token` right after logging in | `JWT_SECRET` differs between api-gateway and login-service | Make them identical, restart both |
| `Direct access is not allowed` through the gateway | `GATEWAY_SECRET` differs between services | Make all 5 identical, restart |
| `Service for /course is unavailable` (503) | Nginx cannot reach EC2-2/EC2-3 | Check app containers are running, `APP1_IP`/`APP2_IP` are **private** IPs, and `elp-app-sg` allows 3003-3004 from `elp-gateway-sg` |
| `502 Bad Gateway` from Nginx | Both instances of a service are down | `docker ps` on EC2-2/EC2-3, `docker logs course-service` |
| `required variable APP1_IP is missing` | No root `.env` on EC2-1 | Create it (Task 7.3) |
| `env file ... not found` | Missing service `.env` | `cp <service>/.env.example <service>/.env` |
| Student cannot see a course | Course has `isPublished: false` | Update course with `"isPublished": true` |
| `You must enroll in this course...` | Student is not enrolled (or unenrolled) | Send "Enroll in Course" first |
| `Too many login attempts` | Rate limit hit | Wait 15 minutes or raise `LOGIN_RATE_LIMIT` in `api-gateway/.env` |
| Postman `{{courseId}}` is empty | "Add Course" not sent yet | Run the folders in order |
| `permission denied ... docker.sock` | User not in docker group | `sudo usermod -aG docker ubuntu && newgrp docker` |
| Port 3000 not reachable from laptop | Security group | `elp-gateway-sg` must allow 3000 from `0.0.0.0/0` |
| Changed code on GitHub | EC2 has old code | `git pull` then `docker compose -f <file> up -d --build` |
