# MongoDB Schema and Database Architecture

## 1. Architectural Justification & Database Selection

### 1.1. Why MongoDB?
We selected **MongoDB** over traditional relational databases (SQL) for this e-commerce system based on the following architectural advantages:
- **Schema Flexibility:** E-commerce products feature dynamic and heterogeneous attributes (e.g., apparel requires size/color, while electronics require technical specifications). Document-oriented storage accommodates custom attributes effortlessly (using JSON objects) without requiring disruptive `ALTER TABLE` operations.
- **Optimized Read Performance via Embedding:** MongoDB enables embedding related sub-documents directly within a single parent document (e.g., embedding `OrderItem` inside `Order`). This guarantees that fetching an order with all its line items requires only a single index lookup, eliminating expensive SQL `JOIN` operations.
- **High Throughput & Scalability:** E-commerce applications experience high read-to-write traffic ratios. MongoDB handles high-throughput read operations efficiently and natively supports Horizontal Scaling (Sharding) to accommodate future growth.

### 1.2. ERD Conceptual Relationships
Derived from our Class Diagram, the conceptual entity relationships are defined as follows:
- **User (1) ---- < Has > ---- (1) Cart** (Partial - Total)
- **User (1) ---- < Places > ---- (0..*) Order** (Partial - Total)
- **Product (1) ---- < Contains > ---- (1..*) Variant** (Partial - Total)
- **Variant (1) ---- < Relates to > ---- (0..*) CartItem** (Partial - Total)
- **Cart (1) ---- < Contains > ---- (0..*) CartItem** (Partial - Total)
- **Variant (1) ---- < Relates to > ---- (0..*) OrderItem** (Partial - Total)
- **Order (1) ---- << Comprises >> ---- (1..*) OrderItem** (Total - Total, Weak Entity Relationship)
- **Order (1) ---- < Paid via > ---- (0..*) PaymentTransaction** (Partial - Total)

### 1.3. Embedding vs. Referencing Rationale
- **Referencing (`variants` -> `products`):** `Variant` documents are kept in an independent collection and reference their parent `Product`. This separation ensures that high-frequency inventory updates (stock deduction) perform atomic operations without risking write lock contention on the parent product.
- **Embedding (`CartItem` inside `carts`):** The array of items within a user's active cart is small and invariably accessed/updated together. Embedding eliminates unnecessary lookup overhead.
- **Embedding (`OrderItem` inside `orders`):** Order details must represent an immutable historical snapshot. Upon checkout completion, fields such as `sku`, `attributes`, `productName`, and `priceAtPurchase` are frozen inside the embedded `items` array to guarantee data integrity even if the catalog changes later.
- **Referencing (`payment_transactions` -> `orders`):** Separated into its own collection to effectively track failed, pending, or retried payment attempts without bloating the `Order` document.

---

## 2. MongoDB Collections Schema

*Note on Architecture & Deployment:*
- *Currency Data:* All monetary fields use `Decimal128` to prevent floating-point precision errors.
- *Transactions:* The checkout process (creating Order, deducting Variant stock, clearing Cart) requires ACID Multi-document Transactions. MongoDB must be deployed as a **Replica Set** to support this feature.

```javascript
// ==========================================
// Collection: users
// ==========================================
const usersSchema = {
  _id: ObjectId,              // Primary Key (Auto-generated)
  email: String,              // Unique Index
  passwordHash: String,       // Hashed password string
  role: String,               // Enum: "CUSTOMER" | "SELLER_ADMIN"
  createdAt: Date             // Timestamp of registration
};

// ==========================================
// Collection: products
// ==========================================
const productsSchema = {
  _id: ObjectId,              // Primary Key
  name: String,               // Text Index (for full-text search)
  description: String,        // Product description text
  category: String,           // Index (for catalog filtering)
  images: [String],           // Array of image asset URLs
  isArchived: Boolean         // Soft-delete flag
};

// ==========================================
// Collection: variants
// ==========================================
const variantsSchema = {
  _id: ObjectId,              // Primary Key
  productId: ObjectId,        // Reference -> products collection (Index)
  sku: String,                // Unique Stock Keeping Unit Code (Unique Index)
  attributes: Object,         // Flexible JSON (e.g., { size: "L", color: "Red" } or { ram: "8GB" })
  price: Decimal128,          // Current selling price (Decimal128 for precision)
  stock: Number               // Current available inventory countz
};

// ==========================================
// Collection: carts
// ==========================================
const cartsSchema = {
  _id: ObjectId,              // Primary Key
  userId: ObjectId,           // Reference -> users collection (Unique Index)
  totalAmount: Decimal128,    // Cached total value of items in cart
  
  // EMBEDDED CartItem Array
  items: [
    {
      variantId: ObjectId,    // Reference -> variants collection
      quantity: Number        // Item quantity selected by user
    }
  ]
};

// ==========================================
// Collection: orders
// ==========================================
const ordersSchema = {
  _id: ObjectId,              // Primary Key
  userId: ObjectId,           // Reference -> users collection (Index)
  status: String,             // Enum: "PENDING" | "SHIPPED" | "DELIVERED" | "CANCELLED"
  totalAmount: Decimal128,    // Final invoice amount
  deliveryInfo: {             // Shipping details sub-document
    name: String,             // Recipient full name
    phone: String,            // Contact phone number
    address: String           // Shipping street address
  },
  createdAt: Date,            // Order creation timestamp
  
  // EMBEDDED OrderItem Array (Immutable Historical Snapshot)
  items: [
    {
      variantId: ObjectId,    // Reference -> variants collection (for inventory restock if cancelled)
      sku: String,            // Captured snapshot of SKU
      productName: String,    // Captured snapshot of product name
      attributes: Object,     // Captured snapshot of variant attributes (size, color, etc.)
      priceAtPurchase: Decimal128, // Captured snapshot of variant price
      quantity: Number        // Quantity purchased
    }
  ]
};

// ==========================================
// Collection: payment_transactions
// ==========================================
const paymentTransactionsSchema = {
  _id: ObjectId,              // Primary Key
  orderId: ObjectId,          // Reference -> orders collection (Index)
  idempotencyKey: String,     // Unique Index (to prevent duplicate charges)
  amount: Decimal128,         // Processed payment amount
  status: String,             // Enum: "PENDING" | "SUCCESS" | "FAILED"
  createdAt: Date             // Transaction execution timestamp
};