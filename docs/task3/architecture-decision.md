# Architecture Decision Record — E-commerce System

- **Project:** CO3103 Software Engineering Project
- **Decision:** Layered architecture implemented as a modular monolith, using a client–server model
- **Status:** Proposed — confirm technology and security details with the team before final submission
- **Owner:** Minh Quốc
- **Scope:** Task 3.2; this document also records decisions that affect Task 3.3–3.5

## 1. Context and constraints

The system is an e-commerce application with customer-facing product browsing, cart management, checkout, order history, authentication, inventory management, and administrative catalog/order operations. The existing Task 2 class diagram already separates boundary/UI classes, controllers, services, interfaces, and data entities. The architecture should preserve that separation and give the team a practical implementation path.

The project brief asks for an architecture justified by requirements and warns that a fashionable architecture does not automatically receive a higher evaluation. The team should therefore prefer the simplest design that supports the required workflows.

### Relevant design drivers

- **Maintainability:** separate HTTP handling, business rules, and persistence code.
- **Consistency:** checkout and cancellation must coordinate order, payment, and inventory changes according to the agreed business rules.
- **Security:** authenticate protected operations and authorize access to a user's own cart and orders.
- **Scalability:** avoid server-local session state so application instances can be replicated if needed.
- **Testability:** business services should be testable without starting the web server or using a real payment provider.
- **Delivery effort:** keep deployment and local development manageable for a small course project.

## 2. Alternatives considered

| Option | Advantages | Trade-offs for this project | Decision |
|---|---|---|---|
| Layered modular monolith | Clear separation of concerns; straightforward local setup; easy end-to-end testing; one deployable backend | Requires discipline to keep module boundaries clear; scaling is mainly at application-instance level | **Selected** |
| Clean / Hexagonal Architecture | Strong dependency boundaries; easy to substitute infrastructure adapters | More abstractions and boilerplate than necessary unless the team needs strict domain isolation | Could be adopted selectively inside modules |
| Microservices | Independent deployment and scaling of services | Adds network calls, service discovery/observability, deployment overhead, and distributed consistency concerns for checkout | Not selected for the current MVP |

## 3. Decision

Use a **client–server architecture** with a React single-page application (SPA), a REST API backend, and MongoDB. Implement the backend as a **layered modular monolith**: modules are separated by business domain but are deployed as one backend application.

The intended request flow is:

`React UI → REST route/controller → application service → repository/model → MongoDB`

Responses return through the same layers. Controllers should translate HTTP requests/responses; business rules belong in services; repositories isolate persistence details.

### Backend modules

- **Auth:** registration/login, password hashing, token validation and role checks.
- **Catalog:** product listing/details, archive visibility, variant information.
- **Cart:** add/update/remove cart items and calculate the current cart total.
- **Order:** checkout orchestration, order history, order status transitions and cancellation rules.
- **Inventory:** stock validation and atomic stock updates/restoration.
- **Payment:** payment transaction records, idempotency, and a `PaymentGateway` interface with a mock implementation for the project.
- **Admin:** protected product/variant management and administrative order queries.

These are logical modules, not independently deployed services. A module should call another module through its service interface rather than reaching into its internal implementation.

## 4. Mapping to the Task 2 class diagram

| Existing class-diagram concept | Architectural responsibility |
|---|---|
| `Boundary` / page classes (e.g. product, cart, order pages) | React UI components; render data and collect user actions |
| `Controller` classes (e.g. `OrderController`, `CheckoutController`) | REST endpoints, input validation, status codes and response DTOs |
| `Service` classes (e.g. `OrderService`, `CheckoutService`, `InventoryService`) | Business rules and workflow orchestration |
| `PaymentGateway` interface | Port for payment processing; a mock adapter can implement it |
| Entity/data classes (`User`, `Product`, `Variant`, `Cart`, `Order`, `OrderItem`, `PaymentTransaction`) | Domain/data structures persisted through repositories |
| Repository/model layer | MongoDB queries, indexes and persistence mapping |

The class diagram and API contract must use the same names and field semantics. In particular, the team should agree on variant attributes, order status values, order-item snapshots, and whether payment transactions are stored separately before implementation.

## 5. Important implementation decisions

### 5.1 Authentication and authorization

Use a stateless bearer-token approach for the REST API unless the team explicitly chooses an HTTP-only cookie design. For the bearer-token option, the client sends:

`Authorization: Bearer <access-token>`

Protected routes must verify the token and role. Cart and order-history handlers must derive the user identity from the authenticated principal rather than trusting a client-supplied `userId`. A customer may only read or modify their own cart and orders; administrative operations require an admin role.

Token storage in the browser is a security-sensitive choice. The team must document the actual implementation and avoid putting secrets or signing keys in the repository.

### 5.2 Checkout orchestration and data consistency

`CheckoutService` coordinates the checkout workflow. It should validate the cart and stock, create or record the payment attempt according to the agreed payment flow, create the order, and commit stock/order changes consistently. The exact transaction boundary must match the Task 2 sequence/activity diagrams.

If MongoDB multi-document transactions are used, the MongoDB deployment must support them (for example, a replica set, including a single-node replica set in local development). Do not claim that a transaction is available in a standalone MongoDB server.

Payment-provider calls cannot be rolled back like database writes. Keep payment processing behind `PaymentGateway`, make retries idempotent, and define compensation/failure behavior in the checkout sequence. Do not hold a database transaction open around a slow external network call unless the team has explicitly justified that design.

### 5.3 Inventory

Perform stock changes using atomic conditional updates, for example updating a variant only when its current stock is at least the requested quantity. Check the matched/modified result and reject the checkout if stock is insufficient. The exact implementation must also prevent duplicate checkout retries from decrementing stock twice.

### 5.4 Persistence and data model alignment

MongoDB is the proposed persistence store, consistent with the team's current schema draft. Before implementation, reconcile the ER diagram, schema document, class diagram and sequence diagrams. At minimum, agree on:

- one canonical order-status enum;
- whether `Variant` has flexible `attributes` or fixed option fields;
- a consistent representation for prices (integer minor units/VND or an explicitly chosen decimal type);
- an order-item snapshot sufficient to preserve the purchased product/variant name, SKU/options and purchase price;
- a separate payment-transaction record if failed attempts or pre-order payment attempts must be retained.

These are consistency decisions to confirm with the database owner, not independent changes to make silently.

## 6. Consequences

### Benefits

- Matches the existing controller/service/entity separation in the Task 2 class diagram.
- Keeps the MVP straightforward to build, run and test.
- Allows the team to test services using repositories and a mock payment gateway.
- Supports horizontal replication of a stateless backend if required later.
- Preserves clear module boundaries so a future module can be extracted if a real need emerges.

### Costs and limitations

- The backend is deployed as one unit; a failure or deployment affects all modules.
- Developers must enforce module boundaries by convention.
- Shared-database transaction behavior requires careful testing.
- A modular monolith does not automatically solve race conditions; atomic updates, idempotency and appropriate transaction handling are still required.

## 7. Validation checklist

- [ ] The backend routes/controllers do not contain business logic.
- [ ] Services can be unit-tested independently of HTTP.
- [ ] Protected routes verify authentication and role.
- [ ] Customers cannot access another user's cart or orders.
- [ ] Checkout retry behavior is idempotent.
- [ ] Concurrent checkout cannot oversell stock.
- [ ] Payment failure and cancellation paths match the activity/sequence diagrams.
- [ ] MongoDB transaction requirements are reflected in local/deployment configuration.
- [ ] Task 2 diagrams, database schema and API contracts use consistent names and status values.
- [ ] The final report records the actual technologies and any deviations from this decision.
