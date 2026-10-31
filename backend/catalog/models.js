// Defines the data structure (schema) of Product and Variant in MongoDB.
// Based on docs/task3/mongodb-schema.md.
//
// The line "mongoose.models.X || mongoose.model(...)" means: if the model was already declared in
// another file, reuse it instead of declaring it twice (which would cause an error).

const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// A product (for example: "Round-neck T-shirt").
const productSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 200, index: "text" },
    description: { type: String, default: "" },
    category: { type: String, required: true, index: true },
    images: { type: [String], default: [] },
    isArchived: { type: Boolean, default: false }, // true = archived (hidden from customers)
  },
  { collection: "products" }
);

// A variant of a product (for example: size M, black). Each variant has its own price and stock.
const variantSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    sku: { type: String, required: true, unique: true }, // product code, must be unique
    attributes: { type: Schema.Types.Mixed, default: {} }, // for example { size: "M", color: "Black" }
    price: { type: Schema.Types.Decimal128, required: true },
    stock: { type: Number, required: true, min: 0, default: 0 },
    // OpenAPI has this field but the Task 3.3 schema does not, so it was added here (default false).
    isArchived: { type: Boolean, default: false },
  },
  { collection: "variants" }
);

const Product = mongoose.models.Product || mongoose.model("Product", productSchema);
const Variant = mongoose.models.Variant || mongoose.model("Variant", variantSchema);

module.exports = { Product, Variant };
