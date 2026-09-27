# E-Commerce Microservices Platform

A microservices-based e-commerce system built as part of the **CO3103 – Software Engineering Project** at Ho Chi Minh City University of Technology (HCMUT). The system demonstrates end-to-end e-commerce workflows (browsing, cart, checkout, payment, order tracking) using an independently deployable service architecture, with a strong focus on **DevOps practices** (containerization, CI/CD, cloud deployment).

## Demo

- **Live demo:** [add deployed link here]
- **Video walkthrough:** [add link here]
- **API documentation (Swagger/OpenAPI):** [add link here]

## Motivation

Traditional monolithic e-commerce codebases become difficult to scale and maintain as features grow — a bug in the payment flow can bring down product browsing, and every team change requires redeploying the entire application. This project addresses that by splitting the system into independently deployable services, each owning its own data and responsibility, allowing teams to scale, test, and deploy features (e.g. checkout, inventory) independently.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React |
| Backend | Node.js, Express |
| Database | MongoDB (per-service database) |
| Containerization | Docker, Docker Compose |
| CI/CD | GitHub Actions |
| Cloud Deployment | [AWS / GCP / Azure — fill in whichever you use] |
| API Style | REST |
| Auth | JWT-based authentication |

## Architecture

The system follows a **microservices architecture**, chosen over a monolith because each business domain (auth, catalog, cart, checkout, inventory, orders, payment) has distinct scaling needs and data ownership boundaries, and independent deployability is a core learning objective of the advanced DevOps track.

```
                              ┌────────────────┐
                              │   React SPA    │
                              │   (Frontend)   │
                              └───────┬────────┘
                                      │
                              ┌───────▼────────┐
                              │  API Gateway /  │
                              │  index.js entry │
                              └───────┬────────┘
          ┌──────────┬──────────┬────┴─────┬──────────┬──────────┐
          ▼          ▼          ▼           ▼          ▼          ▼
      ┌───────┐  ┌───────┐  ┌────────┐ ┌─────────┐ ┌────────┐ ┌────────┐
      │ Auth  │  │ Cart  │  │Catalog │ │Checkout │ │Inventory│ │ Orders │
      └───┬───┘  └───┬───┘  └───┬────┘ └────┬────┘ └───┬────┘ └───┬────┘
          │          │          │            │          │          │
          ▼          ▼          ▼            ▼          ▼          ▼
      ┌─────────────────────────────────────────────────────────────┐
      │                  MongoDB (per-service databases)             │
      └─────────────────────────────────────────────────────────────┘
                                      │
                              ┌───────▼────────┐
                              │    Payment      │
                              │    Service      │
                              └────────────────┘
```

### Services

| Service | Responsibility |
|---|---|
| **auth** | User registration, login, JWT issuance/validation |
| **catalog** | Product listing, search, categories |
| **cart** | Shopping cart management per user session |
| **checkout** | Orchestrates cart → order conversion, validation |
| **inventory** | Stock levels, reservation, availability checks |
| **orders** | Order lifecycle, status tracking, history |
| **payment** | Payment processing and transaction records |

## Getting Started

### Prerequisites
- Node.js ≥ 18
- Docker & Docker Compose
- MongoDB (or use the containerized instance via Docker Compose)

### Run locally with Docker Compose (recommended)

```bash
# Clone the repository
git clone https://github.com/minhquoc2712/ecommerce-microservices-platform.git
cd ecommerce-microservices-platform

# Copy environment variables
cp .env.example .env

# Start all services
docker-compose up --build
```

The frontend will be available at `http://localhost:3000` and the API gateway at `http://localhost:5000` (adjust to your actual ports).

### Run a single service manually (for development)

```bash
cd backend/auth
npm install
npm run dev
```

## DevOps / Advanced Track

This project's advanced/innovation focus is **Cloud-Native Deployment & DevOps**:

- **Containerization:** every service is containerized with Docker; `docker-compose.yml` orchestrates local multi-service startup
- **CI/CD:** GitHub Actions pipeline automatically builds, tests, and deploys on push to `main` (see `.github/workflows`)
- **Cloud deployment:** [describe your actual deployment target, e.g. AWS ECS / EC2, and how the database is hosted/backed up]
- **Monitoring/Logging:** [describe what you use, e.g. centralized logging, health-check endpoints]

## API Documentation

Representative endpoints (see full OpenAPI spec at `/docs` or `docs/` folder):

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Authenticate and receive JWT |
| GET | `/api/catalog/products` | List products |
| POST | `/api/cart` | Add item to cart |
| POST | `/api/checkout` | Convert cart to order |
| GET | `/api/orders/:id` | Get order status |
| POST | `/api/payment` | Process payment for an order |

## Testing

```bash
cd backend/<service-name>
npm test
```

Tests cover normal, edge, and failure scenarios for core workflows (e.g. checkout with insufficient stock, invalid payment, expired JWT).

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
│   └── index.js          # API gateway entry point
├── frontend/              # React application
├── docs/                  # Design docs, diagrams, API spec
├── docker-compose.yml
└── .github/workflows/     # CI/CD pipelines
```

## Team

| Name | Role |
|---|---|
| [Your name] | [Backend / Frontend / DevOps] |

## Generative AI Usage Declaration

_(Required by CO3103 course policy)_

This project used AI assistance for: [e.g. brainstorming architecture options, debugging Docker configuration, drafting documentation]. All AI-assisted code and design decisions were reviewed, tested, and understood by the team before submission.

## License

This project was developed for educational purposes as part of CO3103 at HCMUT.