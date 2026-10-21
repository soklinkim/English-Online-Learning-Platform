# English Online Learning Platform

Backend microservices for an online English learning platform with **JWT authentication**, **role-based access control (Admin / Student)** at an **API Gateway**, **MongoDB**, **Docker**, and **Nginx load balancing** across AWS EC2 instances.

## Microservices

| Microservice | Port | Responsibility | Database |
|---|---|---|---|
| API Gateway | 3000 | Single entry point, JWT verification, RBAC, routing | – |
| Registration Service | 3001 | Account creation, student management | `elp_auth` |
| Login Service | 3002 | Login, JWT generation, profile, password | `elp_auth` |
| Course Service (×2) | 3003 | Courses and enrollments | `elp_course` |
| Lesson Service (×2) | 3004 | Lessons and learning progress | `elp_lesson` |
| Nginx Load Balancer | 80 | Round robin + failover for Course / Lesson | – |

```
Postman ──► API Gateway :3000 ──► Registration :3001
            (JWT + RBAC)     ├──► Login :3002
                             └──► Nginx LB ──► Course :3003 / Lesson :3004  (EC2-2)
                                           └──► Course :3003 / Lesson :3004  (EC2-3)
```

## Roles

- **Admin** – manage courses and lessons, view students, enrollments and progress reports
- **Student** – browse and enroll in courses, open lessons, complete lessons, track progress

## Run locally with Docker

```bash
# 1. create .env in every service folder from .env.example and fill in the values
# 2. start all containers
docker compose up -d --build
# 3. import postman/English-Learning-Platform.postman_collection.json, baseUrl = http://localhost:3000
```

## Deploy on AWS EC2 (3 instances)

| EC2 | Command |
|---|---|
| EC2-1 Gateway | `docker compose -f docker-compose.ec2-gateway.yml up -d --build` |
| EC2-2 / EC2-3 App | `docker compose -f docker-compose.ec2-app.yml up -d --build` |

## Documentation

- [Project requirements and architecture](docs/01-PROJECT-REQUIREMENTS-AND-ARCHITECTURE.md) – services, ports, URLs, APIs, database design, security, load balancing
- [Step-by-step implementation guide](docs/02-STEP-BY-STEP-IMPLEMENTATION-GUIDE.md) – local setup, GitHub, Docker, EC2 deployment, Postman testing, screenshot checklist

## Tech Stack

Node.js · Express 5 · MongoDB Atlas · Mongoose · JSON Web Token · bcrypt · http-proxy-middleware · Axios · Docker · Docker Compose · Nginx · AWS EC2
