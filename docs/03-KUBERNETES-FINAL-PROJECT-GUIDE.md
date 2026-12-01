# English Online Learning Platform on Kubernetes (Final Project Guide)

CLD 376 – Cloud Native Development · Final Project · Minikube

This guide deploys the same 5 microservices from the midterm onto a Kubernetes cluster (Minikube) using **YAML files only**. It walks through every command in order and lists the screenshots to take for the final documentation.

---

## 0. How the project meets each guideline

| # | Guideline | How it is done | File |
|---|---|---|---|
| 1 | Kubernetes deployment with YAML only | 6 Deployments, 6 Services, 1 Ingress, 1 PVC, 2 ConfigMaps, 1 Secret, all applied with `kubectl apply -f` | `k8s/*.yaml` |
| 2 | Multiple Pods | 8 pods: gateway (2 containers), registration, login, course ×2, lesson ×2, log-viewer | `k8s/04-deployment.yaml` |
| 3 | All requests through the API Gateway | Every API path in the Ingress points to `api-gateway-service`. All microservice Services are `ClusterIP` (not reachable from outside), and each service rejects requests without the gateway's secret header (403) | `k8s/05-service.yaml`, `k8s/06-ingress.yaml` |
| 4 | Cloud database | MongoDB Atlas, connection strings stored in a Kubernetes Secret, one database per domain (`authentication`, `courses`, `lessons`) | `k8s/examples/01-secrets.example.yaml` |
| 5 | Fanout DNS | Ingress on host **`elp.soklin.com`**: `/register`, `/auth`, `/course`, `/lesson` → API Gateway; `/logs` → log viewer | `k8s/06-ingress.yaml` |
| 6 | Kubernetes Volume shared by multiple containers | One PersistentVolumeClaim mounted in **all 9 containers**: 7 app containers write logs into it, a sidecar container and an nginx pod read them | `k8s/03-volume.yaml` |
| 7 | Local deployment | Minikube with the Docker driver on Windows | – |
| – | Load balancing (from the midterm) | `course-service` and `lesson-service` run 2 replicas each, and the Kubernetes Service spreads requests across them (`servedBy` shows the pod name) | `k8s/04-deployment.yaml` |

---

## 1. Architecture

```
                    Postman / Browser
                           │
             http://elp.soklin.com   (Windows hosts file → 127.0.0.1)
                           │       minikube tunnel
                           ▼
          ┌───────────────────────────────────────────┐
          │  NGINX INGRESS CONTROLLER  (Fanout)       │
          │   /register /auth /course /lesson /health │──┐
          │   /logs                                   │──┼──────────────┐
          └───────────────────────────────────────────┘  │              │
                                                         ▼              ▼
 ┌──────────────── namespace: elp ─────────────────────────────────────────────────┐
 │                                                                                  │
 │   api-gateway-service :3000                         log-viewer-service :80       │
 │   ┌──────────── Pod: api-gateway ───────────┐       ┌── Pod: log-viewer ──┐      │
 │   │ [api-gateway] JWT + RBAC   [log-tailer] │       │ [nginx] /logs/      │      │
 │   └──────┬──────────────────────────────────┘       └─────────▲───────────┘      │
 │          │ x-gateway-key + x-user-* headers                     │ read           │
 │   ┌──────┴───────────┬─────────────────┬───────────────────┐    │                │
 │   ▼                  ▼                 ▼                   ▼    │                │
 │ registration-svc  login-svc     course-service :3003  lesson-service :3004       │
 │   :3001             :3002       ┌────────┬────────┐   ┌────────┬────────┐        │
 │ [Pod]             [Pod]         │ Pod 1  │ Pod 2  │◄─►│ Pod 1  │ Pod 2  │        │
 │   │                 │           └───┬────┴───┬────┘   └───┬────┴───┬────┘        │
 │   │   every container writes logs ──┼────────┼────────────┼────────┼──► PVC      │
 │   │                 │               │        │            │        │  elp-logs-pvc│
 └───┼─────────────────┼───────────────┼────────┼────────────┼────────┼─────────────┘
     ▼                 ▼               ▼        ▼            ▼        ▼
  MongoDB Atlas: authentication     MongoDB Atlas: courses   MongoDB Atlas: lessons
```

### Pods and containers

| Deployment | Replicas | Container(s) | Image | Port | Kubernetes DNS name |
|---|---|---|---|---|---|
| api-gateway-deployment | 1 | api-gateway + log-tailer (sidecar) | `c3line/elp-api-gateway:2.0`, `busybox:1.36` | 3000 | `api-gateway-service` |
| registration-deployment | 1 | registration-service | `c3line/elp-registration-service:2.0` | 3001 | `registration-service` |
| login-deployment | 1 | login-service | `c3line/elp-login-service:2.0` | 3002 | `login-service` |
| course-deployment | **2** | course-service | `c3line/elp-course-service:2.0` | 3003 | `course-service` |
| lesson-deployment | **2** | lesson-service | `c3line/elp-lesson-service:2.0` | 3004 | `lesson-service` |
| log-viewer-deployment | 1 | nginx | `nginx:1.27-alpine` | 80 | `log-viewer-service` |

### Files

```
english-learning-platform/
├── k8s/
│   ├── 00-namespace.yaml          namespace "elp"
│   ├── 01-secrets.yaml            YOUR secrets (create it in Step 3, git-ignored)
│   ├── 02-configmap.yaml          service URLs, LOG_DIR, nginx config for /logs
│   ├── 03-volume.yaml             PersistentVolumeClaim (shared logs)
│   ├── 04-deployment.yaml         all 6 Deployments
│   ├── 05-service.yaml            all 6 Services
│   ├── 06-ingress.yaml            fanout Ingress for elp.soklin.com
│   └── examples/
│       └── 01-secrets.example.yaml
└── */utils/fileLogger.js          request logger that writes to the volume
```

### What changed in the application code

- **`utils/fileLogger.js`** (new, in all 5 services) writes one line per request to the console, to `$LOG_DIR/<pod-name>.log` and to `$LOG_DIR/all-services.log`. When `LOG_DIR` is not set (for example `npm run dev`), it only logs to the console.
- **`api-gateway/server.js`**
  - `agent: false` on the proxy opens a new connection per request. Without it, the gateway reuses one keep-alive connection and every request lands on the same course/lesson pod, so load balancing would not show.
  - `TRUST_PROXY=1` makes Express read the real client IP from the Ingress, so the login rate limiter counts per client instead of per Ingress.

---

## 2. Prerequisites

- Docker Desktop (running)
- Minikube and kubectl (already used in Activities 8–11)
- A Docker Hub account (`c3line`)
- MongoDB Atlas, with Network Access allowing your IP (or `0.0.0.0/0` for the demo)
- Postman

Open **PowerShell** in the project folder:

```powershell
cd "c:\Users\Asus\Documents\Cloud Native Project\english-learning-platform"
```

---

## 3. Step-by-step deployment

### Step 1 – Start Minikube, the dashboard and the Ingress controller

```powershell
minikube start --driver=docker
minikube addons enable ingress
minikube status
kubectl get pods -n ingress-nginx
```

Wait until `ingress-nginx-controller` is `1/1 Running`. Then open the dashboard in a **second** terminal and leave it open:

```powershell
minikube dashboard
```

📸 **Screenshot:** `minikube start` output, `minikube status`, ingress-nginx pods, empty dashboard.

### Step 2 – Build the Docker images and push them to Docker Hub

```powershell
docker login

docker build -t c3line/elp-api-gateway:2.0          ./api-gateway
docker build -t c3line/elp-registration-service:2.0 ./registration-service
docker build -t c3line/elp-login-service:2.0        ./login-service
docker build -t c3line/elp-course-service:2.0       ./course-service
docker build -t c3line/elp-lesson-service:2.0       ./lesson-service

docker push c3line/elp-api-gateway:2.0
docker push c3line/elp-registration-service:2.0
docker push c3line/elp-login-service:2.0
docker push c3line/elp-course-service:2.0
docker push c3line/elp-lesson-service:2.0
```

> Version **2.0** contains the new file logger. Version 1.0 (Activity 9) does not write to the volume.

**Offline option (no Docker Hub):** after `docker build`, load each image straight into Minikube:

```powershell
minikube image load c3line/elp-api-gateway:2.0
# ...repeat for the other 4 images
minikube image ls | Select-String elp-
```

> Don't use `minikube image build`. The `.dockerignore` files exclude `Dockerfile`, and that command then fails with "failed to read dockerfile".

📸 **Screenshot:** `docker build` finished, `docker push` output, images on Docker Hub (Docker Desktop → Images → My Hub).

### Step 3 – Create the Secret file

```powershell
Copy-Item k8s\examples\01-secrets.example.yaml k8s\01-secrets.yaml
notepad k8s\01-secrets.yaml
```

Fill in the values from your `.env` files:

| Key in `01-secrets.yaml` | Copy from |
|---|---|
| `JWT_SECRET` | `login-service/.env` → `JWT_SECRET` |
| `GATEWAY_SECRET` | any service's `.env` → `GATEWAY_SECRET` (it is the same in all 5) |
| `ADMIN_REGISTER_KEY` | `registration-service/.env` → `ADMIN_REGISTER_KEY` |
| `MONGO_URI_AUTH` | `login-service/.env` → `MONGO_URI` (database `authentication`) |
| `MONGO_URI_COURSE` | `course-service/.env` → `MONGO_URI` (database `courses`) |
| `MONGO_URI_LESSON` | `lesson-service/.env` → `MONGO_URI` (database `lessons`) |

`k8s/01-secrets.yaml` is in `.gitignore`. **Never push it to GitHub, and blur the values in screenshots.** For the documentation, screenshot `k8s/examples/01-secrets.example.yaml` instead.

### Step 4 – Apply the YAML files

Apply them in order, so you can screenshot each step:

```powershell
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-secrets.yaml
kubectl apply -f k8s/02-configmap.yaml
kubectl apply -f k8s/03-volume.yaml
kubectl apply -f k8s/04-deployment.yaml
kubectl apply -f k8s/05-service.yaml
kubectl apply -f k8s/06-ingress.yaml
```

Or apply everything at once. The files are numbered, so the order is still correct:

```powershell
kubectl apply -f k8s/
```

Wait for everything to start (each service connects to MongoDB Atlas first):

```powershell
kubectl rollout status deployment -n elp
```

📸 **Screenshot:** each `kubectl apply` output.

### Step 5 – Check pods, services, volume and ingress

```powershell
kubectl get all -n elp
kubectl get pods -n elp -o wide
kubectl get svc -n elp
kubectl get pvc -n elp
kubectl get ingress -n elp
kubectl get endpointslices -n elp
kubectl describe pod -n elp -l app=api-gateway
```

Expected result:

- 8 pods `Running`. The gateway pod shows `2/2` (two containers).
- PVC `elp-logs-pvc` is `Bound`.
- `course-service` and `lesson-service` each have **2 endpoints** (2 pod IPs) in `kubectl get endpointslices`. The older `kubectl get endpoints` shows the same thing but prints a "deprecated" warning on Kubernetes 1.33+.
- Every service log shows `You successfully connected to MongoDB!`:

```powershell
kubectl logs -n elp deploy/registration-deployment
kubectl logs -n elp deploy/course-deployment
```

In the dashboard, switch the namespace dropdown (top left) to **elp**.

📸 **Screenshot:** `kubectl get all -n elp`, `get pvc`, `get ingress`, `get endpointslices`, `describe pod` (Containers section), MongoDB connected logs, dashboard Deployments / Pods / Services / Persistent Volume Claims / Ingresses pages.

### Step 6 – Fanout DNS: domain name + tunnel

**6.1 Add the domain to the Windows hosts file.** Open Notepad **as Administrator**, open `C:\Windows\System32\drivers\etc\hosts`, and add this line at the end:

```
127.0.0.1   elp.soklin.com
```

> The hosts file sends `elp.soklin.com` to your own laptop only. It does not need to be a domain you own, and nobody else is affected. Avoid using a real domain such as your school's, because the hosts file would block the real website on your laptop.

**6.2 Start the tunnel** in a **new PowerShell window opened as Administrator** (port 80 needs it), and keep it open for the whole demo:

```powershell
minikube tunnel
```

**6.3 Test the fanout in a browser:**

| URL | Goes to | Expected |
|---|---|---|
| http://elp.soklin.com/ | API Gateway | `"API Gateway is working"` |
| http://elp.soklin.com/health | API Gateway | `{"service":"api-gateway","status":"UP"}` |
| http://elp.soklin.com/logs/ | Log viewer (nginx) | list of `.log` files |
| http://elp.soklin.com/course/viewallcourse | API Gateway | `401 No token provided` (correct: needs login) |

📸 **Screenshot:** hosts file, `minikube tunnel` window, `kubectl get ingress -n elp` (shows host `elp.soklin.com`), the browser tabs above with the URL bar visible.

### Step 7 – Test every API in Postman

Import `postman/ELP-Kubernetes-Final-Tests.postman_collection.json`. Every request already uses **`http://elp.soklin.com`**, has its body and token set, and checks its expected status code. Fill in `adminKey` (and `expiredToken`) in the collection **Variables** tab. The full request list with expected results is in `docs/04-API-TEST-DATA.md`.

Suggested order (save the token from each login as a Bearer token):

1. `POST /register/userregister`: student, then admin (with `adminKey`)
2. `POST /auth/login`: admin → copy the admin token
3. `POST /course/addcourse` (admin) → copy the course `_id`
4. `PUT /course/updatecourse/:id`, `GET /course/viewallcourse`, `GET /course/searchcourse?keyword=grammar`, `GET /course/viewcourse/:id`
5. `POST /lesson/addlesson` (admin, use the course id), `PUT /lesson/updatelesson/:id`
6. `POST /auth/login`: student → copy the student token
7. `POST /course/enroll/:courseId`, `GET /course/mycourses`
8. `GET /lesson/viewlessons/:courseId`, `GET /lesson/viewlesson/:id`, `POST /lesson/completelesson/:id` with `{"quizScore": 85}`, `GET /lesson/myprogress/:courseId`
9. `GET /auth/myprofile`, `PUT /auth/changepassword`
10. Admin: `GET /register/viewallstudents`, `GET /course/enrollments?courseId=`, `GET /lesson/progressreport/:courseId`
11. Clean-up tests: `DELETE /course/unenroll/:courseId`, `DELETE /lesson/deletelesson/:id`, `DELETE /course/deletecourse/:id`, `DELETE /register/deletestudent?email=`

📸 **Screenshot:** each request with the URL (`http://elp.soklin.com/...`), the body and the response visible, plus the matching MongoDB Atlas document for create/update calls.

### Step 8 – Load balancing demo

Send `GET http://elp.soklin.com/course/viewallcourse` (with a token) **5–6 times**. The `servedBy` field changes between the two course pods, for example:

```
"servedBy": "course-deployment-67d64d4756-gwxj6"
"servedBy": "course-deployment-67d64d4756-2rkrp"
```

Do the same with `GET /lesson/viewlessons/:courseId` for the two lesson pods. Compare the names with `kubectl get pods -n elp`.

> The Service picks a pod for each new connection at random, not strictly in turn, so you may see the same pod 2–3 times in a row. Keep sending until both names appear.

📸 **Screenshot:** two Postman responses with different `servedBy` values, and `kubectl get pods -n elp` showing the same pod names.

### Step 9 – Kubernetes Volume demo (shared logs)

**9.1 Multiple containers write to the same volume.** After some Postman calls, open http://elp.soklin.com/logs/:

```
all-services.log                       ← every pod appends to this ONE file
api-gateway-deployment-xxxx.log
course-deployment-xxxx-aaaaa.log       ← course pod 1
course-deployment-xxxx-bbbbb.log       ← course pod 2
lesson-deployment-xxxx-ccccc.log
lesson-deployment-xxxx-ddddd.log
login-deployment-xxxx.log
registration-deployment-xxxx.log
```

Open `all-services.log`. Each line shows the pod that wrote it, for example:

```
2026-11-27T15:59:13.212Z [api-gateway-deployment-6c96df9c7c-45r8g] GET /lesson/viewlessons/... -> 200 (73ms)
2026-11-27T15:59:13.292Z [lesson-deployment-5944445d9b-csl5x] GET /lesson/viewlessons/... -> 200 (64ms)
```

**9.2 The same file seen from different containers:**

```powershell
# 1) from the API Gateway container
kubectl exec -n elp deploy/api-gateway-deployment -c api-gateway -- ls -l /var/log/elp
kubectl exec -n elp deploy/api-gateway-deployment -c api-gateway -- tail -n 5 /var/log/elp/all-services.log

# 2) from a course-service container (a different pod)
kubectl exec -n elp deploy/course-deployment -- tail -n 5 /var/log/elp/all-services.log

# 3) from the nginx log-viewer container
kubectl exec -n elp deploy/log-viewer-deployment -- tail -n 5 /var/log/elp/all-services.log
```

**9.3 Sidecar container in the same pod (like Activity 11).** The gateway pod has a second container, `log-tailer`, that only reads the volume:

```powershell
kubectl logs -n elp deploy/api-gateway-deployment -c log-tailer -f
```

Send a request in Postman. The line appears in this terminal straight away. Press `Ctrl+C` to stop.

**9.4 The data survives a pod restart** (PersistentVolumeClaim, unlike `emptyDir` in Activity 11):

```powershell
kubectl delete pod -n elp -l app=log-viewer
kubectl get pods -n elp -w        # wait for the new log-viewer pod, then Ctrl+C
```

Refresh http://elp.soklin.com/logs/. The old files are still there.

📸 **Screenshot:** `/logs/` listing, `all-services.log` content, the three `kubectl exec` outputs, the `log-tailer` output, before/after the pod delete, dashboard → Persistent Volume Claims.

### Step 10 – Security tests

| Test | How | Expected |
|---|---|---|
| No token | `GET /course/viewallcourse` without Authorization | `401 Access denied. No token provided.` |
| Invalid token | Bearer `abc.def.ghi` | `401 Invalid token` |
| Wrong role | student token on `DELETE /register/deletestudent?email=...` | `403 Access forbidden. This API is only for role: admin` |
| Wrong password | `POST /auth/login` with a bad password | `401 Invalid email or password` |
| Validation | `POST /course/addcourse` with an empty body | `400 Validation failed` |
| Not enrolled | student `GET /lesson/viewlessons/:courseId` for a course they did not join | `403 You must enroll...` |
| Unknown route | `GET http://elp.soklin.com/internal/anything` | `404` (no Ingress path) |
| Direct microservice call (bypassing the gateway) | see the command below | `403 Direct access is not allowed` |

```powershell
kubectl exec -n elp deploy/log-viewer-deployment -- wget -qO- http://course-service:3003/course/viewallcourse
# -> wget: server returned error: HTTP/1.1 403 Forbidden
```

📸 **Screenshot:** each test.

### Step 11 – Stop, restart and clean up

```powershell
# Stop for today (everything comes back with "minikube start")
minikube stop

# Next time
minikube start --driver=docker
kubectl get pods -n elp            # wait until all are Running
minikube tunnel                    # Administrator window, keep open

# After changing application code: rebuild, push, restart pods
docker build -t c3line/elp-course-service:2.0 ./course-service
docker push c3line/elp-course-service:2.0          # or: minikube image load ...
kubectl rollout restart deployment/course-deployment -n elp

# Remove the whole project from the cluster
kubectl delete namespace elp
```

> If you reuse the tag `2.0` for a new build, Minikube keeps the old cached image (`imagePullPolicy: IfNotPresent`). Use `minikube image load` again, or bump the tag (`2.1`) in `04-deployment.yaml`.

---

## 4. Documentation checklist (Final Project template)

| Template section | What to put there | Source in this guide |
|---|---|---|
| 1 Introduction | Midterm description + "now deployed on Kubernetes with Ingress, volume and replicas" | Section 0 |
| 2 Objective | Rewrite guidelines 1–7 as objectives | Section 0 table |
| 3 Architecture Diagram | Redraw Section 1 in draw.io (your midterm style): Ingress → Gateway → services → Atlas, plus the PVC | Section 1 |
| 4 Technologies / Tools | Node.js, Express 5, MongoDB Atlas, Mongoose, JWT, bcrypt, http-proxy-middleware, Docker, Docker Hub, Kubernetes, Minikube, kubectl, NGINX Ingress, PersistentVolumeClaim, ConfigMap, Secret, busybox, nginx, Postman | – |
| 5 Microservice Details | Name + port table and the API tables from the midterm | Section 1 + midterm doc |
| 6 POD and Container Details | "Pods and containers" table, `kubectl get pods -o wide`, `describe pod` | Steps 5, 9.3 |
| 7.1 Deployment YAML | Screenshots of `k8s/04-deployment.yaml` (also 00, 02, 03 and the secrets example) | Step 4 |
| 7.2 Service YAML | Screenshots of `k8s/05-service.yaml` | Step 4 |
| 8 Fanout Mechanism | `06-ingress.yaml`, hosts file, tunnel, browser screenshots of the different paths | Step 6 |
| 9 Volume Implementation | `03-volume.yaml`, the `volumeMounts` parts of `04-deployment.yaml`, the Step 9 screenshots | Step 9 |
| 10 Postman API calls | All Step 7, 8 and 10 screenshots | Steps 7, 8, 10 |
| 11 GitHub Link | Repo link (push the `k8s/` folder and the code changes first) | Section 6 |

The grading rubric also asks for **testing results, challenges and conclusions**. Section 5 lists real challenges from this deployment.

---

## 5. Challenges and solutions (for the documentation)

| Challenge | Cause | Solution |
|---|---|---|
| All requests went to the same course pod | Node's proxy reused one keep-alive connection, and a Kubernetes Service only balances per connection | `agent: false` in the gateway proxy, so there is a new connection per request |
| `minikube image build` failed: "failed to read dockerfile" | `.dockerignore` excludes the `Dockerfile` | Build with `docker build`, then `docker push` or `minikube image load` |
| Old activity resources (NodePort 30001/30080) in the `default` namespace | Activities 8–11 left Services behind | Separate `elp` namespace and `ClusterIP` services; only the Ingress is public |
| Ingress apply error: `failed calling webhook validate.nginx.ingress.kubernetes.io` | The ingress controller was still starting | Wait for `ingress-nginx-controller` to be `1/1 Running`, then apply again |
| Secrets must not be on GitHub | MongoDB passwords and the JWT secret | Kubernetes Secret file in `.gitignore`, with a template committed instead |
| The first draft used the school's real domain (`aupp.com`) | A hosts-file entry overrides real DNS, and a project domain should not borrow a real organisation's name | Changed the Ingress host to a personal domain, `elp.soklin.com` |
| `emptyDir` loses data when the pod is deleted (Activity 11) | Its lifetime is tied to the pod | PersistentVolumeClaim, shared by all pods and kept across restarts |

---

## 6. Save the work to GitHub

```powershell
git status                     # k8s/01-secrets.yaml must NOT be listed
git add k8s docs .gitignore */utils/fileLogger.js */server.js
git commit -m "Deploy on Kubernetes: fanout ingress, shared log volume, 2 replicas"
git push
```

---

## 7. Troubleshooting

| Symptom | Check | Fix |
|---|---|---|
| Pod `ErrImagePull` / `ImagePullBackOff` | `kubectl describe pod -n elp <pod>` | Image not on Docker Hub or the name is misspelled. Push it, or `minikube image load` |
| Pod `CrashLoopBackOff` | `kubectl logs -n elp <pod>` | Usually `MongoDB connection error`: check the `MONGO_URI_*` values and the Atlas Network Access list |
| Pod `Running` but `0/1` READY | `kubectl describe pod` → Readiness probe failed | `/health` returns 503 while the database is disconnected. Same fix as above |
| `CreateContainerConfigError` | `kubectl describe pod` | Secret `elp-secrets` is missing or a key is misspelled. Apply `01-secrets.yaml` |
| After `minikube start`, the 4 database pods show `Error` / `CrashLoopBackOff` | `kubectl logs -n elp deploy/login-deployment --previous` shows `querySrv ECONNREFUSED ... mongodb.net` | The pods started before CoreDNS was ready. Run `kubectl rollout restart deployment -n elp` |
| `elp.soklin.com` does not open | Is `minikube tunnel` running as Administrator? Is the hosts line saved? | Restart the tunnel. Run `ipconfig /flushdns` |
| `/logs/` shows `403` or is empty | `kubectl logs -n elp deploy/course-deployment` shows `[LOGGER] cannot write` | `kubectl exec -n elp deploy/log-viewer-deployment -- ls -ld /var/log/elp` must show `drwxrwxrwx` |
| Every 401 says "Invalid token" | `JWT_SECRET` differs between gateway and login | Both read the same Secret key. Re-apply the Secret and run `kubectl rollout restart deployment -n elp` |
| 403 "Direct access is not allowed" through the gateway | `GATEWAY_SECRET` mismatch | Same as above |
| A code change does not show up | Old image cached | Rebuild, `minikube image load` (or push a new tag), then `kubectl rollout restart` |

Fallback if the tunnel will not work (the gateway stays the only entry point):

```powershell
kubectl port-forward -n elp svc/api-gateway-service 3000:3000
# then send requests to http://localhost:3000 instead of http://elp.soklin.com
```

### Demo day: start everything (about 5 minutes)

```powershell
# 1. Open Docker Desktop from the Start menu. Wait for "Engine running".
docker info                       # prints details = Docker is ready

# 2. Normal PowerShell, in the project folder
minikube start                    # wait for "Done!"
kubectl get pods -n elp           # wait until all 8 show Running (1-2 min)

# 3. ONLY if some pods show Error / CrashLoopBackOff (DNS was not ready yet)
kubectl rollout restart deployment -n elp

# 4. ADMINISTRATOR PowerShell - keep this window open during the demo
minikube tunnel
```

5. Browser: http://elp.soklin.com/health shows `"status":"UP"` (type `http://`).
6. Postman: send **2.1 Login admin** and **2.2 Login student Dara** again (tokens expire after 1 hour).
7. Optional: `minikube dashboard` in another window, namespace **elp**.

### After the demo

```powershell
# Ctrl+C in the tunnel window, then:
minikube stop                     # data, images, Secret and logs are kept
```
Never run `minikube delete`: it removes the whole cluster (images, Secret and the log volume).
