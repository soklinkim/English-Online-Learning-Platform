# English Online Learning Platform

Backend microservices for an online English learning platform, deployed on **Kubernetes (Minikube)**. It uses **JWT authentication** and **role-based access control (Admin / Student)** at an **API Gateway**, **MongoDB Atlas** as the cloud database, a **fanout Ingress** on `elp.soklin.com`, and a **shared Kubernetes Volume** for logs.

## Microservices

| Microservice | Port | Pods | Responsibility | Database (Atlas) |
|---|---|---|---|---|
| API Gateway | 3000 | 1 (+ log-tailer sidecar) | Single entry point, JWT verification, RBAC, routing | – |
| Registration Service | 3001 | 1 | Account creation, student management | `authentication` |
| Login Service | 3002 | 1 | Login, JWT generation, profile, password | `authentication` |
| Course Service | 3003 | **2** (load balanced) | Courses and enrollments | `courses` |
| Lesson Service | 3004 | **2** (load balanced) | Lessons and learning progress | `lessons` |
| Log viewer (nginx) | 80 | 1 | Serves the shared log volume at `/logs/` | – |

```
Postman ──► http://elp.soklin.com ──► NGINX Ingress (fanout)
                                        ├─ /register /auth /course /lesson /health / ──► API Gateway (JWT + RBAC)
                                        │                                                 ├──► registration-service
                                        │                                                 ├──► login-service
                                        │                                                 ├──► course-service  (2 pods)
                                        │                                                 └──► lesson-service  (2 pods)
                                        └─ /logs ──► log-viewer (nginx)

All pods mount the same volume (elp-logs-pvc) at /var/log/elp.
Microservices reject any request that does not come through the gateway (403).
```

## Roles

- **Admin**: manage courses and lessons, view students, enrollments and progress reports
- **Student**: browse and enroll in courses, open lessons, complete lessons, track progress

## Run on Minikube

```powershell
minikube start
minikube addons enable ingress

# 1. create k8s/01-secrets.yaml from k8s/examples/01-secrets.example.yaml (never commit it)
# 2. apply everything
kubectl apply -f k8s/

# 3. add "127.0.0.1  elp.soklin.com" to C:\Windows\System32\drivers\etc\hosts
# 4. in an Administrator PowerShell (keep it open)
minikube tunnel
```

Then open http://elp.soklin.com/health and import `postman/ELP-Kubernetes-Final-Tests.postman_collection.json`.

## Kubernetes files

| File | Contents |
|---|---|
| `k8s/00-namespace.yaml` | Namespace `elp` |
| `k8s/01-secrets.yaml` | JWT secret, gateway secret, admin key, MongoDB Atlas URIs (git-ignored, see `k8s/examples/`) |
| `k8s/02-configmap.yaml` | Service URLs, log folder, nginx config for the log viewer |
| `k8s/03-volume.yaml` | PersistentVolumeClaim `elp-logs-pvc` (shared log volume) |
| `k8s/04-deployment.yaml` | 6 Deployments, 8 pods |
| `k8s/05-service.yaml` | 6 ClusterIP Services |
| `k8s/06-ingress.yaml` | Fanout Ingress for `elp.soklin.com` |

## Documentation

- [Kubernetes final project guide](docs/03-KUBERNETES-FINAL-PROJECT-GUIDE.md): step-by-step build, deploy, test and troubleshooting
- [API test data](docs/04-API-TEST-DATA.md): every request in order, expected results and the screenshot checklist

The midterm version (AWS EC2 + Docker Compose + Nginx load balancer) is in the git history before the Kubernetes changes.

## Tech Stack

Node.js · Express 5 · MongoDB Atlas · Mongoose · JSON Web Token · bcrypt · http-proxy-middleware · Axios · Docker · Kubernetes (Minikube) · NGINX Ingress · Docker Hub
