// Defines the data structure of Order and PaymentTransaction (a payment attempt).
// Based on docs/task3/mongodb-schema.md.

const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const orderSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: {
      type: String,
      enum: ["PENDING", "SHIPPED", "DELIVERED", "CANCELLED"],
      default: "PENDING",
      index: true,
    },
    totalAmount: { type: Schema.Types.Decimal128, required: true },
    deliveryInfo: { name: String, phone: String, address: String },
    // List of order items. This is a snapshot taken when the order was placed, so price and name never change later.
    items: [
      {
        _id: false,
        variantId: { type: Schema.Types.ObjectId, ref: "Variant", required: true },
        sku: String,
        productName: String,
        attributes: { type: Schema.Types.Mixed, default: {} },
        priceAtPurchase: Schema.Types.Decimal128,
        quantity: { type: Number, min: 1 },
      },
    ],
    // Reason for cancelling the order (OpenAPI has it, the Task 3.3 schema does not, so it was added here).
    cancelReason: { type: String, default: null },
  },
  {
    collection: "orders",
    // Mongoose automatically adds createdAt (when created) and updatedAt (when last changed).
    timestamps: { createdAt: "createdAt", updatedAt: "updatedAt" },
  }
);

const paymentTransactionSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    idempotencyKey: { type: String, unique: true, sparse: true },
    amount: Schema.Types.Decimal128,
    status: { type: String, enum: ["PENDING", "SUCCESS", "FAILED"], default: "PENDING" },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "payment_transactions" }
);

const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);
const PaymentTransaction =
  mongoose.models.PaymentTransaction ||
  mongoose.model("PaymentTransaction", paymentTransactionSchema);

module.exports = { Order, PaymentTransaction };
