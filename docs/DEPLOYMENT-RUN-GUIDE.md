# `ecomut` — Deployment, Operational Runbook & DevOps Guide (Task 5.3 & Track 6a)

**CO3103 – Software Engineering Project** · Ho Chi Minh City University of Technology (HCMUT – VNU-HCM)  
**Academic Supervisor:** M.Sc. Nguyễn Minh Tâm · **Student Group:** Group 4 (CC01)

---

## 1. Architectural Overview & System Topology

The `ecomut` e-commerce platform implements a **Layered Modular Monolith** architecture designed for enterprise-grade developer velocity, deterministic local development, and zero-downtime cloud containerization:

```text
                                [ CLIENT BROWSERS ]
                                         │
                         ┌───────────────┴───────────────┐
                         │                               │
                Customer Storefront             Seller/Admin Portal
              (React 19 + Tailwind CSS v4)     (Strict TypeScript SPA)
                         │                               │
                         └───────────────┬───────────────┘
                                         │ HTTP REST (JSON / Bearer JWT)
                                         ▼
                      ┌─────────────────────────────────────┐
                      │    Nginx 1.27 Reverse Proxy (3000)  │
                      │  - Static Studio Image Caching      │
                      │  - SPA Deep-Link Fallback           │
                      │  - Upstream Load Balancing          │
                      └──────────────────┬──────────────────┘
                                         │ /api/v1/* & /health
                                         ▼
         ┌───────────────────────────────────────────────────────────────┐
         │              Express 5 Modular Monolith Runtime (5000)        │
         │  routes  ──►  controllers  ──►  domain services  ──►  models  │
         │                                                               │
         │  auth │ catalog │ cart │ checkout │ inventory │ orders-admin  │
         │                                                               │
         │  - Structured JSON Logging      - JWT RBAC Middleware         │
         │  - Real-Time /health Diagnostics - Decimal128 Monetary Guard   │
         └───────────────┬───────────────────────────────┬───────────────┘
                         │                               │
                         ▼                               ▼
         ┌───────────────────────────────┐   ┌───────────────────────────┐
         │  MongoDB 7 (WiredTiger Engine)│   │ Simulated Payment Gateway │
         │  - Docker / Mongo Atlas Cloud │   │ - Idempotency Keys        │
         │  - Automated Gzip Snapshots   │   │ - Atomic Rollback Guard   │
         └───────────────────────────────┘   └───────────────────────────┘
```

---

## 2. Local Development Run Instructions

### Prerequisites
- **Node.js:** Version ≥ 18 LTS (Recommended: Node.js 20 or 22 LTS).
- **npm:** Version ≥ 9.
- *(Optional)* **Docker Desktop:** Only needed for full containerized testing.

### Option A — Fastest 1-Command Local Startup (No Docker Required)
Works identically across **Windows (PowerShell / Command Prompt / Git Bash)**, **macOS**, and **Linux**:

```bash
# 1. Clone repository
git clone https://github.com/minhquoc2712/ecommerce-microservices-platform.git
cd ecommerce-microservices-platform

# 2. Install all dependencies and launch both servers concurrently
npm.cmd run install:all   # On Linux/macOS: npm run install:all
npm.cmd run dev           # On Linux/macOS: npm run dev
```

*Note on Database Autodetection:* If port `27017` has no active MongoDB, `backend/db.js` automatically starts an embedded persistent WiredTiger MongoDB instance (`mongodb-memory-server`) in `backend/.mongo-local-data/` and seeds all **70 products, 135 variants, 273 studio images, and 3 demo accounts**.

**Application URLs:**
- **Customer Storefront:** `http://localhost:5173`
- **Seller / Admin Portal:** `http://localhost:5173/#/admin`
- **Backend Health Check:** `http://localhost:5000/health`

---

## 3. Containerized Deployment with Docker Compose

### 3.1 Standard Development Stack
```bash
# Build and run MongoDB 7, Backend, and Nginx Frontend in background
docker compose up --build -d

# Verify all services are healthy
docker compose ps
```

Access:
- **Unified Web Storefront:** `http://localhost:3000`
- **Admin Portal:** `http://localhost:3000/#/admin`
- **Backend Direct:** `http://localhost:5000/health`

To stop:
```bash
docker compose down
```

### 3.2 Production High-Availability Stack (`docker-compose.prod.yml`)
For cloud VM deployments (AWS EC2, GCP Compute Engine, Azure VM, DigitalOcean Droplet):

```bash
# Launch production stack with CPU/Memory limits, restart: always, and JSON logging
npm.cmd run docker:prod   # Or: docker compose -f docker-compose.prod.yml up --build -d
```

### 3.3 Cloud PaaS Blueprint (`render.yaml` + MongoDB Atlas)
For managed cloud deployment without managing VM infrastructure:
1. Provision a managed **MongoDB Atlas** cluster (M0/M10, Singapore region `ap-southeast-1`) with automated daily snapshots and obtain the `mongodb+srv://` connection URI.
2. Connect the GitHub repository in **Render** using the Blueprint manifest `render.yaml`, which provisions:
   - `ecomut-backend-api`: Docker Web Service built from `backend/Dockerfile`, probed via `GET /health`, with `LOG_FORMAT=json` and auto-generated `JWT_SECRET`.
   - `ecomut-frontend-web`: Static CDN Site built from `frontend/` with SPA rewrite rules (`/* -> /index.html`).
3. Configure `MONGO_URI` on the backend service and `VITE_API_URL` on the frontend service; every push to `main` after CI passes triggers automated cloud deployment.

---

## 4. Cloud Database Management & Disaster Recovery Runbook (Track 6a)

### 4.1 Automated Database Backup Routine
`ecomut` provides cross-platform automated snapshot scripts supporting both host `mongodump` and containerized MongoDB instances.

```bash
# Cross-platform automated snapshot
npm run backup

# Linux/macOS automated bash script (with 7-day retention rotation)
chmod +x ./scripts/backup-db.sh
./scripts/backup-db.sh ./backups

# Windows PowerShell automated script
.\scripts\backup-db.ps1 -BackupDir "./backups" -RetentionDays 7
```

### 4.2 Disaster Recovery & Database Restoration
In the event of database corruption or hardware failure:

```bash
# Linux/macOS Restore
./scripts/restore-db.sh ./backups/ecomut_mongo_backup_20261122_120000.gz

# Windows PowerShell Restore
.\scripts\restore-db.ps1 -BackupFile "./backups/ecomut_mongo_backup_20261122_120000.gz"
```

**Disaster Recovery Metrics:**
- **Recovery Point Objective (RPO):** $< 24$ hours (via daily automated scheduled snapshots).
- **Recovery Time Objective (RTO):** $< 30$ minutes (deterministic single-command restoration with drop & replay).

---

## 5. Operational Monitoring & Observability (Track 6a)

### 5.1 Real-Time Health Diagnostics (`GET /health`)
The backend provides a standardized JSON health and telemetry endpoint for cloud orchestrators (Kubernetes liveness/readiness probes, AWS Route53/ELB health checks, Datadog):

```json
{
  "status": "ok",
  "message": "E-commerce Backend is running!",
  "uptime": 1420,
  "timestamp": "2026-11-22T09:30:00.000Z",
  "database": {
    "status": "connected",
    "host": "localhost",
    "name": "ecommerce"
  },
  "system": {
    "nodeVersion": "v22.12.0",
    "platform": "win32",
    "memoryMb": {
      "heapUsed": 48,
      "heapTotal": 72,
      "rss": 115
    }
  },
  "version": "1.2.0"
}
```

### 5.2 Structured Operational Logging
When running in production or with `LOG_FORMAT=json`, the backend outputs structured NDJSON entries with request method, status, path, latency, and client IP:

```json
{"level":"info","timestamp":"2026-11-22T09:31:12.102Z","method":"POST","path":"/api/v1/checkout","status":201,"durationMs":42,"ip":"::1"}
{"level":"warn","timestamp":"2026-11-22T09:31:15.340Z","method":"DELETE","path":"/api/v1/admin/products/507f1f...","status":200,"durationMs":18,"ip":"::1"}
```

---

## 6. Automated Testing Verification (56 Automated Tests)

To execute the complete deterministic backend unit & Sprint 2 system-scenario test harness (**38 / 38 passing**):

```bash
npm.cmd test
```

To execute the live Express + MongoDB HTTP integration test suite (**18 / 18 passing** in CI and local MongoDB environments):

```bash
npm.cmd run test:integration
```

Verification output demonstrates zero regressions:
```text
✔ 20 Sprint 1 Domain Unit Tests (Auth, RBAC, Cart, Catalog, Checkout)
✔ 18 Sprint 2 System & Ops Tests (Normal N1-N6, Edge E1-E6, Failure F1-F5, Ops O1)
ℹ tests 38 | pass 38 | fail 0 | cancelled 0
+ 18 Live HTTP/MongoDB Integration Tests (tests/unit/admin-api.test.js) = 56 Total Automated Tests
```
