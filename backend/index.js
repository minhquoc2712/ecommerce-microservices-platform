const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });
require("dotenv").config({ quiet: true });

// Provide safe local development defaults so cloning & running without a .env file works out of the box
if (process.env.NODE_ENV !== "production") {
  process.env.JWT_SECRET =
    process.env.JWT_SECRET || "ecomut_local_dev_secret_co3103";
  process.env.PAYMENT_MOCK_MODE =
    process.env.PAYMENT_MOCK_MODE || "success";
}

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const connectDB = require("./db");

const { router: authRouter } = require("./auth");
const { router: catalogRouter } = require("./catalog");
const { router: cartRouter } = require("./cart");
const { router: checkoutRouter } = require("./checkout");
const { router: inventoryRouter } = require("./inventory");
const { router: ordersRouter } = require("./orders");
const { router: paymentRouter } = require("./payment");
const { router: ordersAdminRouter } = require("./orders-admin"); // Seller/Admin order management
const { router: couponsRouter } = require("./coupons"); // Coupon check (customer) and management (Seller/Admin)
const { errorHandler } = require("./common/http");

const app = express();
app.use(cors());
// Existing order snapshots and product galleries may predate the shop's /cdn directory.
app.set('json replacer', (key, value) => {
  if ((key === 'imageUrl' || key === 'thumbnail' || /^\d+$/.test(key)) && typeof value === 'string' && /^\/images\/(products|hero)\//.test(value))
    return value.replace('/images/', '/cdn/');
  return value;
});
// Only photo forms need a larger JSON body.
app.use(['/api/v1/orders/:orderId/confirm-received', '/api/v1/orders/:orderId/reviews', '/api/v1/admin/product-photos', '/api/v1/admin/orders/:orderId/status'], express.json({ limit: '3mb' }));
app.use(express.json());

// Structured operational request logging for observability (Track 6a)
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const durationMs = Date.now() - start;
    if (process.env.NODE_ENV !== "test" && req.path !== "/health" && req.path !== "/api/v1/health") {
      const logData = {
        level: res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info",
        timestamp: new Date().toISOString(),
        method: req.method,
        path: req.originalUrl || req.url,
        status: res.statusCode,
        durationMs,
        ip: req.ip || req.socket.remoteAddress,
      };
      if (process.env.LOG_FORMAT === "json") {
        console.log(JSON.stringify(logData));
      } else {
        console.log(`[${logData.timestamp}] ${logData.method} ${logData.path} -> ${logData.status} (${logData.durationMs}ms)`);
      }
    }
  });
  next();
});

app.use("/api/v1/auth", authRouter);
// Public + Seller/Admin catalog routes (/products, /categories, /admin/products, ...)
app.use("/api/v1", require("./reviews/routes").router);
app.use("/api/v1", require("./support/routes"));
app.use("/api/v1", catalogRouter);
app.use("/api/v1/cart", cartRouter);
app.use("/api/v1/checkout", checkoutRouter);
app.use("/api/v1/inventory", inventoryRouter);
app.use("/api/v1/orders", ordersRouter);
app.use("/api/v1/payment", paymentRouter);
app.use("/api/v1", ordersAdminRouter);
app.use("/api/v1", couponsRouter);

function getHealthPayload() {
  const dbState = mongoose.connection.readyState;
  const dbStatus = dbState === 1 ? "connected" : dbState === 2 ? "connecting" : "disconnected";
  const memory = process.memoryUsage();
  return {
    status: dbState === 1 ? "ok" : "degraded",
    message: "E-commerce Backend is running!",
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      status: dbStatus,
      host: mongoose.connection.host || "localhost",
      name: mongoose.connection.name || "ecommerce",
    },
    system: {
      nodeVersion: process.version,
      platform: process.platform,
      memoryMb: {
        heapUsed: Math.round(memory.heapUsed / 1024 / 1024),
        heapLimit: Math.round(require('node:v8').getHeapStatistics().heap_size_limit / 1024 / 1024),
        heapTotal: Math.round(memory.heapTotal / 1024 / 1024),
        rss: Math.round(memory.rss / 1024 / 1024),
      },
    },
    version: "1.2.0",
    buildVersion: process.env.RENDER_GIT_COMMIT?.slice(0, 12) || process.env.BUILD_VERSION || require("./package.json").version,
  };
}

app.get("/health", (req, res) => {
  const payload = getHealthPayload();
  res.status(payload.status === "ok" ? 200 : (payload.status === "degraded" ? 200 : 503)).json(payload);
});

app.get("/api/v1/health", (req, res) => {
  const payload = getHealthPayload();
  res.status(payload.status === "ok" ? 200 : (payload.status === "degraded" ? 200 : 503)).json(payload);
});

app.use(errorHandler); // must be registered after all routes

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDB().then(() => {
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT} -> http://localhost:${PORT}`);
    });
  }).catch((error) => {
    console.error('Database initialization failed:', error.message);
    process.exit(1);
  });
}

app.getHealthPayload = getHealthPayload;

module.exports = app;
