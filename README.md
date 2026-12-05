# `ecomut` — Modular-Monolith E-Commerce Platform (CO3103 Group 4)

A full-stack **Layered Modular Monolith** e-commerce platform built for **CO3103 – Software Engineering Project** at **Ho Chi Minh City University of Technology (HCMUT – VNU-HCM)**.

`ecomut` delivers a complete end-to-end retail experience inspired by specialist PC & esports gear storefronts (**70 active products across 7 categories**, **135 SKU variants**, and **273 local multi-angle studio photos**), paired with a dedicated **TypeScript Seller/Admin Portal** (featuring custom modals, date-filtered order fulfillment, and a live **System Health** observability tab), **atomic inventory & checkout safeguards**, **automated unit, system, HTTP, authorization and operations tests**, **Docker Compose containerization (dev & production profiles)**, **Cloud Blueprint (`render.yaml`)**, **automated MongoDB backup/restore**, and **GitHub Actions CI/CD** (**Track 6a: Cloud-Native Deployment & DevOps**).

---

## Quick Links & Project Artifacts

- **GitHub Repository:** `https://github.com/minhquoc2712/ecommerce-microservices-platform.git`
- **Overleaf LaTeX Report (Cloud):** `https://www.overleaf.com/project/6adf00f998e1731c214fd698`
- **Overleaf 1-Click Upload `.zip` (Local in Repo):** `docs/ecomut-overleaf-project.zip` (source tree in `docs/overleaf-report/`)
- **Figma Design File (Cloud — All 13 Wireframes & 14 Mockups):** `https://www.figma.com/design/0sIibK9XVmEfTnrpyXuqkn?node-id=4-2`
- **Master Editable Draw.io & Figma Vector Proofs:**
  - All 22 UML / ER / Architecture / Workflow Diagrams (1 file, 22 tabs): `docs/diagrams/all-21-report-diagrams.drawio`
  - All 14 High-Fidelity `ecomut` UI Mockups (Figma SVG + Draw.io): `docs/figma-mockups/00_ECOMUT_ALL_14_MOCKUPS_FIGMA_CANVAS.svg` & `docs/figma-mockups/ecomut-mockups-all-14-screens.drawio`
  - All 13 Structural Wireframes (Figma SVG + Draw.io): `docs/wireframes/figma-svg/00_ALL_13_WIREFRAMES_FIGMA_CANVAS.svg` & `docs/wireframes/wireframes-all-13-figures.drawio`
  - Full 1-to-1 Figure Index: `docs/DESIGN-PROOF-INDEX.md`

---

## Getting Started (Run Locally on Any Machine)

### Prerequisites
- **Node.js 22.13+ (22.x) or Node.js 24 LTS** and **npm**
- *(Optional)* **Docker Desktop** — **NOT required** for local development! If Docker / local MongoDB on port `27017` is not running, `backend/db.js` automatically starts an embedded MongoDB instance (`mongodb-memory-server`) and seeds all **70 products, 135 SKU variants, 3 demo accounts, cart items, and sample orders**.

---

### Option A — Fastest Local Run (1 Command, No Docker Required)

Works identically on **Windows (PowerShell / CMD / Git Bash)**, **macOS**, and **Linux**:

```bash

# Install backend + frontend dependencies & start both servers
npm run install:all
npm run dev
```

> **Windows PowerShell Tip:** If Windows PowerShell blocks `npm.ps1` (`PSSecurityException`), either run inside **Git Bash / Command Prompt (CMD)** or use `npm.cmd` (e.g., `npm.cmd run install:all` and `npm.cmd run dev`).

*(Note: On the very first run without Docker, `mongodb-memory-server` downloads the local MongoDB binary once (~15–30 seconds), persists data in `backend/.mongo-local-data/`, and auto-seeds all 70 products.)*

Once started, open in your browser:
- **Customer Storefront:** `http://localhost:5173`
- **Seller / Admin Portal:** `http://localhost:5173/#/admin` (or click the **`Seller Portal`** button in the top navigation bar)
- **Backend Health Check:** `http://localhost:5000/health`

In the top header, click **VN / EN** to switch languages or the moon/sun icon to toggle Dark/Light mode (both preferences are persisted in browser storage). Search supports model names, brands, and Vietnamese category keywords such as `"bàn phím"`. The **Best Sellers** section ranks products by total delivered quantity, and the HCMUT Lý Thường Kiệt campus address and interactive map appear in the footer.

---

### Option B — Manual 2-Terminal Development Mode

If you prefer running Backend and Frontend in two separate terminals:

**Terminal 1 — Backend API (`http://localhost:5000`):**
```bash
cd backend
npm install
npm run dev
```

**Terminal 2 — React + Vite Frontend (`http://localhost:5173`):**
```bash
cd frontend
npm install
npm run dev
```

*(Optional: To reset the database back to the clean 70-product demo state at any time, run `npm run seed` from the root or inside `backend/`.)*

---

### Option C — Full Containerized Stack with Docker Compose

Make sure **Docker Desktop** is running, then from the repository root run:

```bash
cp .env.example .env   # first time only: sets JWT_SECRET for the containers
docker compose up --build -d
```

This builds and starts three containers (`ecommerce-mongo`, `ecommerce-backend`, and `ecommerce-frontend` with Nginx reverse proxy) and automatically seeds the demo catalog on first startup:
- **Customer Storefront (Nginx + SPA):** `http://localhost:3000`
- **Seller / Admin Portal:** `http://localhost:3000/#/admin`
- **Backend API Direct:** `http://localhost:5000/health`

To stop the containers:
```bash
docker compose down
```

---

## Deployment & Operations

- **Containers:** `docker-compose.yml` runs the full stack locally; `docker-compose.prod.yml` runs the hardened production stack with CPU/RAM quotas, isolated network, healthchecks, and JSON log rotation.
- **CI/CD & Cloud:** a push to `main` runs CI (`.github/workflows/ci.yml`: frontend lint/tsc/build, backend, integration, authorization and operational tests, and Docker Compose build validation). Cloud Blueprint (`render.yaml`) supports Render PaaS + MongoDB Atlas.
- **Configuration:** copy `.env.example` to `.env`. `JWT_SECRET` is required for production Docker deployments.
- **Full guides:** operational deployment, health checks, rollback, and disaster recovery are documented in [`runbook.md`](runbook.md) and [`docs/DEPLOYMENT-RUN-GUIDE.md`](docs/DEPLOYMENT-RUN-GUIDE.md).

---

## Pre-Seeded Demo Accounts

All demo accounts are automatically seeded on startup with password **`Password123!`**:

| Role | Email | Password | Pre-Seeded State & What to Test |
|---|---|---|---|
| **Customer** | `customer@shop.com` | `Password123!` | Active cart (`Lamzu Maya X 8K` + `Wooting 80HE`), `PENDING` order (test self-service **Cancel & Restock**), and `DELIVERED` order |
| **Customer 2** | `alex@ecomut.edu.vn` | `Password123!` | `SHIPPED` high-value order (`ASUS ROG Zephyrus G14` + `Sihoo Doro C300 Pro`) |
| **Seller / Admin** | `admin@shop.com` | `Password123!` | Full access to `http://localhost:5173/#/admin`: create/edit products + multi-image URLs + SKU variants, `+/-` atomic stock adjustment, Safe Delete (`204`) vs Soft-Archive (`200`), and order status progression (`PENDING → CONFIRMED → SHIPPED → DELIVERED → COMPLETED` or `CANCELLED`) |

---

## Key Features Implemented

1. **Specialist 7-Category Storefront (`frontend/src/` — React 19 + JSX + Tailwind CSS v4):**
   - **70 Active Products & 135 SKU Variants** across `Gaming Mice`, `Keyboards`, `Mousepads`, `Mouse Accessories`, `Headsets`, `Ergonomic Chairs`, and `Laptops`, backed by **273 local studio images** in `frontend/public/cdn/products/` (zero external hotlink failures).
   - **Live Debounced AJAX Search Dropdown** with highlighted query matches and instant navigation.
   - **Sticky Facet Filter Sidebar** (Category, Brand counts, Price range presets, In-Stock toggle, Sort order).
   - **Interactive Product Detail View** with multi-angle thumbnail gallery, technical specifications table, dynamic SKU attribute pills, live stock badges, and out-of-stock button guards.
2. **Stock-Capped Cart, Idempotent Checkout & Simulated Payment Gateway:**
   - Dynamic subtotal calculation from live `Decimal128` variant prices and stock-capped quantity controls.
   - Atomic conditional stock reservation (`{ _id, stock: { $gte: qty } }`) preventing overselling under concurrent requests.
   - Simulated payment gateway supporting both **Payment Approved (`201 Created`)** and **Payment Declined (`402 Payment Required`)** outcomes — automatically rolling back reserved inventory on payment failure.
3. **Dedicated Seller / Admin Portal (`frontend/admin/` — Strict TypeScript):**
   - Full product & SKU variant CRUD with branded custom modals (zero native browser `prompt()`/`confirm()` dialogs), atomic stock adjustment (`+/-` delta presets or exact count), **Referential Deletion Protection** (physical HTTP `204` delete when unreferenced vs HTTP `200` soft-archival `isArchived = true` when referenced by historical orders), date- and status-filtered forward-only order fulfillment (`PENDING → CONFIRMED → SHIPPED → DELIVERED → COMPLETED`) with Screen A6 Cancel Order modal, strict `SELLER_ADMIN` RBAC login guard, and a live **System Health (Track 6a)** observability tab querying `GET /api/v1/health`.

---

## End-to-End Purchase & Fulfillment Walkthrough

1. Run `npm run dev` from the repository root. Open `http://localhost:5173` as a customer and `http://localhost:5173/#/admin` in a separate window/tab as an administrator using the demo accounts in the table above.
2. As the customer, browse products, add items to the cart, and open **Checkout**. Click **Choose a voucher** to inspect eligibility and select a promo code (`WELCOME10` applies a 10% discount). Choose **Cash on Delivery** (or Online Mock Payment) and note the Order ID on the confirmation screen.
3. In the Admin **Orders** tab, search by Order ID (**Find order**), open the order, and click **Accept order**. Click **Ship order**, enter the carrier and tracking code, and confirm handoff to transition the order to `SHIPPED`.
4. As the customer, open **My Orders** and look up the order by Order ID or tracking code. Click **Refresh tracking** to view updated status history, timestamps, and carrier notes.
5. Once delivered, the admin clicks **Mark delivered & COD collected**. To test delivery refusal on another `SHIPPED` order, the customer clicks **Refuse delivery** and submits a reason; when the parcel returns to the warehouse, the admin clicks **Reload** and **Confirm parcel returned to stock** to atomically restore inventory and release coupon usage. Customers can also self-cancel orders still in `PENDING` status.
6. After **Delivered**, the customer can either request a return or click **Confirm receipt**, rate the delivery, and optionally upload private delivery-proof photos. Once the order is **Completed**, click **Write a review** under a purchased item to submit a star rating and optional public review photos (limited to one verified review per product per order).
7. Reopen the product detail page to inspect the updated average rating, star filter, and review photos. In **Reviews & returns**, the admin can reply to reviews and use **Record refund** to log simulated refunds on cancelled or returned paid orders.

Catalog and banner assets live in `frontend/public/cdn`. User-uploaded images are converted to WebP and stored in MongoDB so database backups automatically include uploaded media. Delivery-proof photos are restricted to the order owner and administrators. Vietnamese mode formats prices with a fixed demo rate of `25,000 ₫/USD`, while all persisted order and payment records are stored in USD (`Decimal128`).

## Automated testing

Run from the repository root after installing backend and frontend dependencies.

```bash
npm run test:all
npm run lint
npm run typecheck
npm run build
```

`test:all` runs domain and system tests, HTTP integration tests against MongoDB, authorization tests, and operational checks. The return scenario includes a simulated interruption between restoring stock and releasing a coupon.

---

## System Architecture

The platform implements a **Layered Modular Monolith** (`docs/task3/architecture-decision.md`), isolating domain modules cleanly inside one deployable Node.js + Express 5 runtime backed by MongoDB:

```text
        ┌───────────────────────────────────────────────────────┐
        │          React 19 + Tailwind CSS v4 SPA               │
        │  Customer Storefront (JSX)  │  Admin Portal (TSX)     │
        └──────────────────────────────┬────────────────────────┘
                                       │  REST JSON + Bearer JWT (/api/v1/*)
        ┌──────────────────────────────▼────────────────────────┐
        │           Express 5 Modular Monolith (Port 5000)      │
        │     routes  →  controllers  →  services  →  models    │
        │                                                       │
        │  auth │ catalog │ cart │ coupons │ checkout │ payment │
        │  inventory │ orders │ orders-admin │ reviews │ support│
        └──────────────────┬─────────────────────────┬──────────┘
                           │                         │
                ┌──────────▼──────────┐   ┌──────────▼──────────┐
                │   MongoDB 7 /       │   │  Simulated Payment  │
                │ Embedded WiredTiger │   │  Gateway (UC5/UC10) │
                └─────────────────────┘   └─────────────────────┘
```

### Representative REST API v1 Endpoints (`/api/v1`)

The unified API specification is in `docs/api/openapi-final.yaml`.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | Register a new customer account |
| `POST` | `/api/v1/auth/login` | Public | Authenticate and receive a signed JWT |
| `GET` | `/api/v1/auth/me` | Authenticated | Retrieve current user profile & role |
| `GET` | `/api/v1/products` | Public | Paginated search, category, brand, price & stock filtering |
| `GET` | `/api/v1/products/:id` | Public | Product details, specs, gallery & active SKU variants |
| `GET` | `/api/v1/categories` | Public | Distinct active product categories |
| `GET` | `/api/v1/brands` | Public | Distinct active brands with item counts |
| `GET` | `/api/v1/cart` | Customer | View cart with live `Decimal128` pricing & stock caps |
| `POST` | `/api/v1/cart/items` | Customer | Add SKU variant to cart (guarded by live stock) |
| `PATCH` | `/api/v1/cart/items/:variantId` | Customer | Update item quantity (`1 <= qty <= stock`) |
| `DELETE` | `/api/v1/cart/items/:variantId` | Customer | Remove variant from cart |
| `POST` | `/api/v1/checkout` | Customer | Atomic stock reserve + simulated payment + order commit |
| `GET` | `/api/v1/orders` | Customer | Customer order history with item thumbnail snapshots |
| `POST` | `/api/v1/orders/:orderId/cancel` | Customer | Cancel `PENDING` order & atomically restore stock |
| `GET` | `/api/v1/admin/products` | Seller/Admin | List all products (including archived) & SKU counts |
| `POST` | `/api/v1/products` | Seller/Admin | Create product with gallery images & initial SKU variants |
| `DELETE` | `/api/v1/products/:id` | Seller/Admin | Physical delete (`204`) if unreferenced; soft-archive (`200`) if ordered |
| `PATCH` | `/api/v1/products/:id/variants/:vId/stock` | Seller/Admin | Atomic stock set or `+/-` delta adjustment (`>= 0`) |
| `GET` | `/api/v1/admin/orders` | Seller/Admin | Filter & paginate all customer orders |
| `POST` | `/api/v1/orders/:orderId/refuse` | Order owner | Refuse an in-transit delivery with a reason |
| `POST` | `/api/v1/coupons/validate` | Signed-in customer | Preview the discount for a cart subtotal |
| `PATCH` | `/api/v1/admin/orders/:orderId/status` | Seller/Admin | Advance order or confirm receipt of a refused parcel |
| `POST` | `/api/v1/admin/orders/:orderId/cancel` | Seller/Admin | Admin cancel `PENDING` order + single-shot restock |
| `GET` | `/health` | Public | Container & CI/CD liveness health check |

---

## Repository Structure

```text
.
├── backend/                     # Node.js + Express 5 Modular Monolith
│   ├── auth/                    # JWT auth, bcryptjs hashing & RBAC middleware
│   ├── catalog/                 # Public & Admin product/variant controllers & services
│   ├── cart/                    # Live stock-capped shopping cart module
│   ├── checkout/                # Atomic stock reservation, payment & rollback orchestration
│   ├── common/                  # Shared media upload (WebP) & utility helpers
│   ├── coupons/                 # Promo code validation, redemption & release logic
│   ├── inventory/               # Conditional stock decrement & restock helpers
│   ├── orders/                  # Customer order history, tracking, cancel & return flows
│   ├── orders-admin/            # Seller/Admin order listing, 5-step progression, cancel & refunds
│   ├── payment/                 # Idempotent simulated payment gateway service
│   ├── reviews/                 # Verified purchase reviews & admin replies
│   ├── support/                 # Customer support ticket endpoints
│   ├── migrations/              # catalogData.js (70 products) & seed.js
│   ├── tests/unit/              # Domain, coupon and system scenario tests
│   ├── db.js                    # Zero-config MongoDB resolver (Docker -> Embedded fallback)
│   ├── Dockerfile               # Production Alpine container build
│   └── index.js                 # Express app entry point (with JSON logging & /health telemetry)
├── frontend/                    # React 19 + Vite 8 + Tailwind CSS v4 SPA
│   ├── src/                     # Customer Storefront (JSX)
│   ├── admin/                   # Seller/Admin Portal (Strict TypeScript TSX + System Health)
│   ├── public/cdn/products/     # 273 local studio product photos across 7 categories
│   ├── nginx.conf               # SPA + /api/v1 reverse proxy config for Docker
│   └── Dockerfile               # Multi-stage Node build -> Nginx Alpine image
├── tests/
│   ├── unit/                    # 25 HTTP + MongoDB persistence integration tests
│   ├── security/                # Role-based authorization & ownership tests
│   └── ops/                     # Health check, error handling & structured logging tests
├── scripts/                     # dev-all.js, mongo-tools.js, backup-db.{js,sh,ps1}, restore-db.{js,sh,ps1}
├── docs/
│   ├── api/openapi-final.yaml   # Unified OpenAPI 3.0.3 specification (all REST endpoints)
│   ├── DEPLOYMENT-RUN-GUIDE.md  # Task 5.3 & Track 6a deployment, DR & observability runbook
│   ├── DESIGN-PROOF-INDEX.md    # Complete 1-to-1 map of all report figures to editable sources
│   ├── diagrams/                # all-21-report-diagrams.drawio (22 tabs) + academic/*.drawio
│   ├── figma-mockups/           # 14 editable Figma vector SVGs + Draw.io workbook
│   ├── wireframes/              # 13 editable Figma wireframe SVGs + .fig + Draw.io workbook
│   ├── overleaf-report/         # Full LaTeX report source (Tasks 1–5 + Track 6a)
│   ├── ecomut-overleaf-project.zip # Ready-to-upload Overleaf project archive
│   └── task3/                   # architecture-decision.md & earlier OpenAPI drafts
├── runbook.md                   # Concise operational runbook (startup, health, backup/restore)
├── docker-compose.yml           # 1-command MongoDB 7 + Backend + Frontend dev stack
├── docker-compose.prod.yml      # Production Docker Compose (resource limits, JSON logs, DR mounts)
├── render.yaml                  # Cloud PaaS Blueprint (Render + MongoDB Atlas, Track 6a)
├── package.json                 # Root convenience scripts (install:all, dev, test:all, backup, docker:prod)
└── .github/workflows/ci.yml     # Automated GitHub Actions CI/CD pipeline (Track 6a)
```

---

## Team — Group 4 (CO3103)

**Advisor:** M.Sc. Nguyễn Minh Tâm — Faculty of Computer Science and Engineering, HCMUT.

| Full Name | Student ID | Primary Responsibilities |
|---|---|---|
| **Mã Trần Minh Quốc** | `2353026` | Project Lead, Storefront UI/UX & Catalog Architecture, Checkout/Inventory Integration, DevOps & Containerization (Track 6a) |
| **Huỳnh Minh Tâm** | `2453145` | System Architecture, Database & Chen ER Modeling, REST API & OpenAPI Specification, Backend Domain Services |
| **Nguyễn Duy Tân** | `2453152` | TypeScript Seller/Admin Portal, Order Fulfillment Workflows, Wireframes & Automated Verification Suite |

---

## Generative AI Usage Declaration

*(In compliance with HCMUT CO3103 course policy)*

Generative AI tools were used selectively during development for boilerplate scaffolding, debugging environment compatibility across Windows/Docker setups, formatting LaTeX tables, and reviewing test edge cases. All domain requirements, architectural decisions, database integrity constraints, source code, and verification tests were reviewed, validated, and understood by all Group 4 members prior to submission.

## License

Developed for educational purposes as part of **CO3103 – Software Engineering Project** at **HCMUT (VNU-HCM)**.