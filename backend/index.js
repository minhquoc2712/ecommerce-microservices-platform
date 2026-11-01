
require("dotenv").config();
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
// Seller/Admin catalog routes follow docs/task3/openapi-admin.yaml (/products, /admin/products, ...),
// so this router is mounted at /api/v1 (it used to be /api/v1/catalog).
app.use("/api/v1", catalogRouter);
app.use("/api/v1/cart", cartRouter);       // Giỏ hàng của người dùng
app.use("/api/v1/checkout", checkoutRouter); // Luồng thanh toán và đặt hàng
app.use("/api/v1/inventory", inventoryRouter); // Trừ kho, hoàn kho
app.use("/api/v1/orders", ordersRouter);   // Lịch sử đơn hàng, cập nhật trạng thái
app.use("/api/v1/payment", paymentRouter); // Cổng thanh toán (mock)
app.use("/api/v1", ordersAdminRouter);     // /admin/orders, /admin/orders/:orderId/status, ...

app.get("/health", (req, res) => {
  res.json({ status: "ok", message: "E-commerce Backend is running!" });
});

app.use(errorHandler); // must be registered after all routes

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
});