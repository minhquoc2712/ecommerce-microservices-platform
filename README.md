# E-Commerce Platform

A modular-monolith e-commerce web application built as part of the **CO3103 – Software Engineering Project** at Ho Chi Minh City University of Technology (HCMUT). The system supports end-to-end e-commerce workflows (browsing, cart, checkout, mock payment, order tracking, seller/admin management) and puts a strong focus on **DevOps practices** (containerization, CI/CD, cloud deployment).

## Demo

- **Live demo:** [add deployed link here]
- **Video walkthrough:** [add link here]
- **API documentation (Swagger/OpenAPI):** [add link here]

## Motivation

Small and medium-sized retailers need an e-commerce system they fully own and control, but small teams often deploy manually, which causes downtime, inconsistent environments, and delayed releases. This project builds a focused e-commerce MVP as a **layered modular monolith** (one backend, one MongoDB database, clear module boundaries) and pairs it with Docker, automated tests, and a CI/CD pipeline so that every release is repeatable and observable.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Tailwind CSS v4 |
| Backend | Node.js, Express |
| Database | MongoDB |
| Containerization | Docker, Docker Compose |
| CI/CD | GitHub Actions |
| Cloud Deployment | [AWS / GCP / Azure — fill in whichever you use] |
| API Style | REST (OpenAPI/Swagger) |
| Auth | JWT-based authentication, role-based access (Customer, Seller/Admin) |

## Architecture

The system follows a **client-server, layered architecture implemented as a modular monolith** (see `docs/architecture-decision.md`). It was chosen over microservices because the MVP is built by a three-person team, all modules share one consistent data model (orders, stock, and variants must change together), and a single deployable unit keeps releases, testing, and rollback simple and demonstrable. Module boundaries are kept clear so that a module (e.g. payment) can be extracted into its own service later without rewriting the core domain.

```
        ┌────────────────┐
        │   React SPA    │
        │   (Frontend)   │
        └───────┬────────┘
                │  REST / JSON (JWT)
        ┌───────▼───────────────────────────────────────┐
        │              Express Backend (one app)          │
        │  routes → controllers → services → data access  │
        │                                                 │
        │  auth │ catalog │ cart │ checkout │ inventory   │
        │  orders │ payment                               │
        └───────┬─────────────────────────┬─────────────┘
                │                         │
        ┌───────▼────────┐        ┌───────▼────────┐
        │    MongoDB     │        │  Mock Payment   │
        │ (one database) │        │    Gateway      │
        └────────────────┘        └────────────────┘
```

### Backend modules

| Module | Responsibility |
|---|---|
| **auth** | Registration, login, JWT issuance/validation, role-based access |
| **catalog** | Product listing, search, categories, variants, seller/admin product management |
| **cart** | Shopping cart per user, stock-aware quantity limits |
| **checkout** | Converts a cart into an order after successful mock payment |
| **inventory** | Atomic stock deduction on checkout and stock restoration on cancellation |
| **orders** | Order history, order details, status transitions (Pending → Shipped → Delivered, Pending → Cancelled) |
| **payment** | Mock payment authorization behind a gateway interface, idempotency key, payment transaction records |

## Getting Started

### Prerequisites
- Node.js ≥ 18
- Docker & Docker Compose
- MongoDB (or use the containerized instance via Docker Compose)

### Run locally with Docker Compose (recommended)

```bash
# Clone the repository
git clone https://github.com/minhquoc2712/ecommerce-platform.git
cd ecommerce-platform

# Copy environment variables (never commit the real .env file)
cp .env.example .env

# Start the whole system
docker compose up --build
```

The frontend will be available at `http://localhost:3000` and the backend API at `http://localhost:5000` (adjust to your actual ports).

### Run the backend manually (for development)

```bash
cd backend
npm install
npm run dev
```

## DevOps / Advanced Track

This project's advanced/innovation focus is **Cloud-Native Deployment & DevOps (Track 6a)**:

- **Containerization:** the frontend and backend are containerized with Docker; `docker-compose.yml` starts the whole system locally with one command
- **CI/CD:** a GitHub Actions pipeline builds, tests, creates the container image, and deploys on push to `main`; failed tests block deployment (see `.github/workflows`)
- **Cloud deployment:** [describe your actual deployment target and how the database is hosted and backed up]
- **Monitoring/Logging:** [describe what you use, e.g. container logs and a `/health` endpoint checked by the platform]
- **Rollback:** [link or describe the documented rollback procedure]

## API Documentation

Full OpenAPI specifications are in the `docs/` folder. Representative endpoints (keep this table consistent with the OpenAPI files):

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Authenticate and receive a JWT |
| GET | `/api/products` | List and search products |
| GET | `/api/products/:id` | Product details with variants and stock |
| GET | `/api/cart` | View the current user's cart |
| POST | `/api/orders/checkout` | Pay (mock) and convert the cart into an order |
| GET | `/api/orders` | Order history of the current user |
| POST | `/api/orders/:id/cancel` | Cancel a Pending order (restores stock) |
| PATCH | `/api/admin/orders/:id/status` | Seller/Admin: update order status |
| GET | `/health` | Health check |

## Testing

```bash
cd backend
npm test
```

Tests cover normal, edge, and failure scenarios for core workflows (e.g. checkout with insufficient stock, failed mock payment, cancelling an order twice, Customer accessing an admin endpoint, invalid or expired JWT).

## Project Structure

```
.
├── backend/
│   ├── auth/
│   ├── cart/
│   ├── catalog/
│   ├── checkout/
│   ├── inventory/
│   ├── orders/
│   ├── payment/
│   └── index.js          # Express app entry point
├── frontend/              # React application
├── docs/                  # Design docs, diagrams, OpenAPI specs
├── docker-compose.yml
└── .github/workflows/     # CI/CD pipelines
```

## Team

| Name | Student ID | Role |
|---|---|---|
| Huỳnh Minh Tâm | 2453145 | [fill in] |
| Nguyễn Duy Tân | 2453152 | [fill in] |
| Mã Trần Minh Quốc | 2353026 | [fill in] |

## Generative AI Usage Declaration

_(Required by CO3103 course policy)_

This project used AI assistance for: [e.g. brainstorming design alternatives, reviewing documents, drafting documentation, debugging]. All AI-assisted code and design decisions were reviewed, tested, and understood by the team before submission.

## License

This project was developed for educational purposes as part of CO3103 at HCMUT.