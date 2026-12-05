# Cloud Database Deployment & Migration Guide (Track 6a)

**CO3103 – Software Engineering Project** · HCMUT Group 4 · `ecomut` Platform

---

## 1. Database Architecture Overview

The `ecomut` platform uses **MongoDB 7** with the WiredTiger storage engine. The schema consists of **7 domain collections**:

| Collection | Description | Key Fields |
|---|---|---|
| `users` | Customer and Seller/Admin accounts | `email`, `passwordHash` (bcrypt), `role` (CUSTOMER / SELLER_ADMIN) |
| `products` | Product catalog (70 seeded items, 7 categories) | `name`, `brand`, `category`, `images[]`, `specs`, `isArchived` |
| `variants` | SKU variants with price and stock (135 seeded) | `productId` (ref), `sku` (unique), `attributes`, `price` (Decimal128), `stock` |
| `carts` | Active shopping carts per user | `userId` (ref), `items[].variantId`, `items[].quantity` |
| `orders` | Completed and in-progress orders | `userId`, `status` (PENDING/SHIPPED/DELIVERED/CANCELLED), `items[]` (snapshot), `totalAmount` |
| `payment_transactions` | Payment records with idempotency | `orderId`, `idempotencyKey` (unique), `amount`, `status` (PENDING/SUCCESS/FAILED) |
| `coupons` | Checkout discounts, limits and usage | `code`, `discountType`, `discountValue`, `usedCount` |

### Indexes (created automatically by Mongoose schemas)

- `users.email` — unique
- `variants.sku` — unique
- `variants.productId` — regular index
- `orders.userId` — regular index
- `payment_transactions.idempotencyKey` — unique

---

## 2. Environment Variables for Database Connection

| Variable | Required | Default | Description |
|---|---|---|---|
| `MONGO_URI` | Yes (production) | `mongodb://127.0.0.1:27017/ecommerce` | MongoDB connection string. For cloud: use `mongodb+srv://` URI from MongoDB Atlas |
| `DOCKER_MONGO_URI` | No | `mongodb://mongo:27017/ecommerce` | Only used inside Docker Compose (service name `mongo`) |

### Example `.env` for Cloud Deployment

```env
# Production cloud deployment (MongoDB Atlas)
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/ecommerce?retryWrites=true&w=majority
JWT_SECRET=<generate with: openssl rand -hex 32>
PAYMENT_MOCK_MODE=success
PORT=5000
```

---

## 3. MongoDB Atlas Setup (Cloud Database)

### 3.1 Provision a Managed Cluster

1. Go to [https://cloud.mongodb.com](https://cloud.mongodb.com) and create a free account (or use HCMUT email).
2. Create a new **Shared Cluster** (M0 Free Tier is sufficient for demo):
   - **Provider:** AWS / GCP / Azure
   - **Region:** `ap-southeast-1` (Singapore) for lowest latency from Vietnam
   - **Cluster Name:** `ecomut-cluster`
3. Under **Database Access**, create a database user:
   - **Username:** `ecomut_admin`
   - **Password:** generate a strong password
   - **Role:** `readWriteAnyDatabase`
4. Under **Network Access**, add IP addresses:
   - For development: add your current IP
   - For cloud deployment: add `0.0.0.0/0` (allow from anywhere) or the specific server IP
5. Click **Connect → Drivers → Node.js** and copy the connection string:
   ```
   mongodb+srv://ecomut_admin:<password>@ecomut-cluster.xxxxx.mongodb.net/ecommerce?retryWrites=true&w=majority
   ```

### 3.2 Configure the Backend to Use Atlas

Set the `MONGO_URI` environment variable on the deployment platform:

**For Render (render.yaml):**
- Go to Render Dashboard → `ecomut-backend-api` → Environment
- Set `MONGO_URI` = the Atlas connection string from step 3.1

**For Docker Compose (production):**
```bash
# In .env file at project root
MONGO_URI=mongodb+srv://ecomut_admin:<password>@ecomut-cluster.xxxxx.mongodb.net/ecommerce?retryWrites=true&w=majority
```

**For GitHub Actions CI:**
- The CI workflow uses a local MongoDB service container (`mongo:7` on port 27017)
- No Atlas configuration needed for CI

---

## 4. Running Database Migration / Seed on Cloud

Once the backend is connected to Atlas, run the seed script to populate the 70 products, 135 variants, and 3 demo accounts:

### Option A — From Local Machine (pointing to Atlas)

```bash
# Set MONGO_URI to your Atlas cluster, then run seed
MONGO_URI="mongodb+srv://ecomut_admin:<password>@ecomut-cluster.xxxxx.mongodb.net/ecommerce?retryWrites=true&w=majority" \
  node backend/migrations/seed.js
```

On Windows PowerShell:
```powershell
$env:MONGO_URI = "mongodb+srv://ecomut_admin:<password>@ecomut-cluster.xxxxx.mongodb.net/ecommerce?retryWrites=true&w=majority"
node backend/migrations/seed.js
```

### Option B — Automatic Seed on First Backend Startup

The backend (`backend/db.js`) automatically detects if the database has fewer than 70 products and runs the full seed on startup. So simply deploying the backend with `MONGO_URI` pointing to an empty Atlas cluster will auto-seed.

### Seed Output (Expected)

```text
Connected to MongoDB (mongodb+srv://...ecommerce). Cleaning and seeding ecomut Pro Gear catalog...
Seeded accounts: admin@shop.com, customer@shop.com, alex@ecomut.edu.vn (Password123!)
Seeded 70 active storefront products (+1 archived admin item) and 135 active SKU variants
Seeded 3 sample orders and 2 payment records
```

### Verifying Migration Success

```bash
# From local machine (with mongosh or Atlas Data Explorer)
mongosh "mongodb+srv://ecomut_admin:<password>@ecomut-cluster.xxxxx.mongodb.net/ecommerce" \
  --eval "db.products.countDocuments()" 
# Expected: 71 (70 active + 1 archived)

mongosh "..." --eval "db.variants.countDocuments()"
# Expected: 136 (135 active + 1 archived)

mongosh "..." --eval "db.users.countDocuments()"
# Expected: 3

# Or via the backend health endpoint after deployment:
curl https://<your-backend-url>/health
# Expected: {"status":"ok","database":{"status":"connected",...},...}
```

---

## 5. Docker Compose Database Configuration

### 5.1 Local Development (`docker-compose.yml`)

```yaml
# MongoDB runs as a service container on port 27017
# Data persisted in Docker volume: mongo-data
# Backend connects via: mongodb://mongo:27017/ecommerce
```

### 5.2 Production (`docker-compose.prod.yml`)

```yaml
# MongoDB 7 (jammy) with:
# - CPU limit: 1.5 cores, Memory limit: 1536 MB
# - Named volume: ecomut-mongo-prod-data
# - Backup mount: ./backups:/data/backups
# - Health check: mongosh ping every 10s
# - JSON log rotation: 10 MB × 5 files
# - Isolated bridge network: ecomut-internal-net
```

### 5.3 Cloud PaaS (`render.yaml` + Atlas)

The `render.yaml` blueprint deploys the backend as a Docker web service on Render, with `MONGO_URI` configured manually in the Render Dashboard to point to MongoDB Atlas. The backend is NOT bundled with a MongoDB container — it connects to the external managed Atlas cluster.

---

## 6. Backup & Restore (Disaster Recovery)

Cross-platform backup and restore scripts are located in `scripts/`:

| Script | Platform | Usage |
|---|---|---|
| `scripts/backup-db.js` | Node.js (any OS) | `npm run backup` |
| `scripts/backup-db.sh` | Linux / macOS | `./scripts/backup-db.sh ./backups` |
| `scripts/backup-db.ps1` | Windows PowerShell | `.\scripts\backup-db.ps1 -BackupDir "./backups"` |
| `scripts/restore-db.sh` | Linux / macOS | `./scripts/restore-db.sh ./backups/<archive>.gz` |
| `scripts/restore-db.ps1` | Windows PowerShell | `.\scripts\restore-db.ps1 -BackupFile "./backups/<archive>.gz"` |

**Disaster Recovery SLA:**
- **RPO (Recovery Point Objective):** < 24 hours (daily automated snapshots)
- **RTO (Recovery Time Objective):** < 30 minutes (single-command restore)
- **Retention:** 7 days (automatic pruning of old backups)

See also: [`docs/DEPLOYMENT-RUN-GUIDE.md`](../../docs/DEPLOYMENT-RUN-GUIDE.md) Section 4 and [`runbook.md`](../../runbook.md) for full operational procedures.

---

## 7. Connection Topology Summary

```text
┌─────────────────────────────────────────────────────────────┐
│                    Deployment Scenarios                       │
├─────────────────┬───────────────────────┬───────────────────┤
│   Local Dev     │   Docker Compose      │   Cloud (Render)  │
│   (npm run dev) │   (docker compose up) │   (render.yaml)   │
├─────────────────┼───────────────────────┼───────────────────┤
│ Embedded MongoDB│ Container: mongo:7    │ MongoDB Atlas     │
│ (auto-fallback) │ Port 27017 (internal) │ (M0/M10 Managed)  │
│ .mongo-local-   │ Volume: mongo-data    │ mongodb+srv://    │
│  data/          │                       │                   │
├─────────────────┼───────────────────────┼───────────────────┤
│ Auto-seed on    │ Auto-seed on first    │ Auto-seed on      │
│ first startup   │ backend startup       │ first startup     │
└─────────────────┴───────────────────────┴───────────────────┘
```
