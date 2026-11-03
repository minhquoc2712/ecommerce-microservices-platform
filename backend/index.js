const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });
require("dotenv").config({ quiet: true });

const express = require("express");
const cors = require("cors");
const connectDB = require("./db");

const { router: authRouter } = require("./auth");
const { router: catalogRouter } = require("./catalog");
const { router: cartRouter } = require("./cart");
const { router: checkoutRouter } = require("./checkout");
const { router: inventoryRouter } = require("./inventory");
const { router: ordersRouter } = require("./orders");
const { router: paymentRouter } = require("./payment");
const { router: ordersAdminRouter } = require("./orders-admin"); // Seller/Admin order management
const { errorHandler } = require("./common/http");

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/v1/auth", authRouter);
// Public + Seller/Admin catalog routes (/products, /categories, /admin/products, ...)
app.use("/api/v1", catalogRouter);
app.use("/api/v1/cart", cartRouter);
app.use("/api/v1/checkout", checkoutRouter);
app.use("/api/v1/inventory", inventoryRouter);
app.use("/api/v1/orders", ordersRouter);
app.use("/api/v1/payment", paymentRouter);
app.use("/api/v1", ordersAdminRouter);

app.get("/health", (req, res) => {
  res.json({ status: "ok", message: "E-commerce Backend is running!" });
});

app.get("/api/v1/health", (req, res) => {
  res.json({ status: "ok", message: "E-commerce API v1 is healthy!" });
});

app.use(errorHandler); // must be registered after all routes

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDB().then(() => {
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  });
}

module.exports = app;
