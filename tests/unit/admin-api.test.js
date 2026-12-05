// Tests for the Seller/Admin API (products, variants, stock, orders).
// These tests use a real MongoDB. By default they connect to mongodb://127.0.0.1:27017/ecommerce_test
// (this can be changed with the MONGO_URI environment variable).
//
// Run: node --test "tests/unit/**/*.test.js"

const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

// These libraries are installed in backend/node_modules, so we must point to that folder.
function requireFromBackend(libraryName) {
  const backendFolder = path.join(__dirname, "../../backend");
  const libraryPath = require.resolve(libraryName, { paths: [backendFolder] });
  return require(libraryPath);
}
const express = requireFromBackend("express");
const mongoose = requireFromBackend("mongoose");
const jsonwebtoken = requireFromBackend("jsonwebtoken");

process.env.JWT_SECRET = process.env.JWT_SECRET || "test_secret";

// We test against the team's real models and our real routers.
const { Product } = require("../../backend/catalog/models/Product");
const { Variant } = require("../../backend/catalog/models/Variant");
const { Order } = require("../../backend/orders/models/Order");
const { PaymentTransaction } = require("../../backend/payment/models/PaymentTransaction");
const { router: catalogRouter } = require("../../backend/catalog");
const { router: ordersAdminRouter } = require("../../backend/orders-admin");
const { errorHandler } = require("../../backend/common/http");

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/ecommerce_test";

// Two sample tokens: one for an admin, one for a normal customer.
const adminToken = jsonwebtoken.sign(
  { sub: "admin1", email: "admin@test.com", role: "SELLER_ADMIN" },
  process.env.JWT_SECRET
);
const customerToken = jsonwebtoken.sign(
  { sub: "customer1", email: "customer@test.com", role: "CUSTOMER" },
  process.env.JWT_SECRET
);

let server;
let serverUrl;
let memoryMongo = null;

/* ---------- Helper functions for the tests ---------- */

// Send one request to the test server. Uses the admin token by default.
// Returns { status, body }.
async function sendRequest(method, url, body, token) {
  let tokenToUse = adminToken;
  if (token !== undefined) {
    tokenToUse = token; // passing null means do not send a token
  }

  const headers = { "Content-Type": "application/json" };
  if (tokenToUse) {
    headers.Authorization = "Bearer " + tokenToUse;
  }

  let bodyText = undefined;
  if (body !== undefined) {
    bodyText = JSON.stringify(body);
  }

  const response = await fetch(serverUrl + "/api/v1" + url, {
    method: method,
    headers: headers,
    body: bodyText,
  });

  const responseText = await response.text();
  let responseBody = null;
  if (responseText) {
    responseBody = JSON.parse(responseText);
  }
  return { status: response.status, body: responseBody };
}

// Sample data for creating a product with 1 variant. Any field can be overridden with "overrides".
function buildProductData(overrides) {
  const data = {
    name: "Classic Tee",
    category: "Clothing",
    description: "Cotton",
    variants: [
      {
        sku: "TEE-M",
        attributes: { size: "M" },
        price: { amount: 19.99, currency: "USD" },
        stock: 10,
      },
    ],
  };
  return Object.assign(data, overrides);
}

// Create a sample variant (used when several variants are needed).
function buildVariantData(sku, stock) {
  return {
    sku: sku,
    attributes: {},
    price: { amount: 1, currency: "USD" },
    stock: stock,
  };
}

// Create an order directly in the database (checkout belongs to another module, so the test creates it itself).
// paymentStatus = null means the order has no payment transaction yet.
async function createOrderInDatabase(options) {
  const quantity = options.quantity || 2;
  const price = options.price || 19.99;
  const orderStatus = options.status || "PENDING";
  let paymentStatus = "SUCCESS";
  if (options.paymentStatus !== undefined) {
    paymentStatus = options.paymentStatus;
  }

  const totalAmount = mongoose.Types.Decimal128.fromString((price * quantity).toFixed(2));
  const order = await Order.create({
    userId: new mongoose.Types.ObjectId(),
    status: orderStatus,
    paymentMethod: options.paymentMethod || "MOCK_GATEWAY",
    totalAmount: totalAmount,
    deliveryInfo: { name: "A", phone: "090", address: "HCM" },
    items: [
      {
        variantId: options.variantId,
        sku: "TEE-M",
        productName: "Classic Tee",
        attributes: { size: "M" },
        priceAtPurchase: mongoose.Types.Decimal128.fromString(String(price)),
        quantity: quantity,
      },
    ],
  });

  if (paymentStatus) {
    await PaymentTransaction.create({
      orderId: order._id,
      idempotencyKey: "test-key-" + String(order._id),
      amount: totalAmount,
      status: paymentStatus,
    });
  }
  return order;
}

/* ---------- Setup and cleanup ---------- */

before(async () => {
  try {
    await mongoose.connect(MONGO_URI, { dbName: "ecomut_test_" + new mongoose.Types.ObjectId(), serverSelectionTimeoutMS: 2000 });
  } catch {
    const { MongoMemoryServer } = requireFromBackend("mongodb-memory-server");
    memoryMongo = await MongoMemoryServer.create({ instance: { dbName: "ecommerce_test" } });
    await mongoose.connect(memoryMongo.getUri("ecommerce_test"));
  }
  // Create the indexes up front (for example the unique index of the SKU) before testing.
  await Product.init();
  await Variant.init();
  await Order.init();
  await require('../../backend/reviews/Review').init();
  await PaymentTransaction.init();

  const app = express();
  app.use(express.json());
  app.use("/api/v1", require("../../backend/reviews/routes").router);
  app.use("/api/v1", require("../../backend/support/routes"));
  app.use("/api/v1", catalogRouter);
  app.use("/api/v1", ordersAdminRouter);
  app.use("/api/v1/orders", require("../../backend/orders").router);
  app.use("/api/v1/checkout", require("../../backend/checkout").router);
  app.use("/api/v1", require("../../backend/coupons").router);
  app.use(errorHandler);

  await new Promise(function (resolve) {
    server = app.listen(0, resolve); // port 0 = the operating system picks a free port
  });
  serverUrl = "http://127.0.0.1:" + server.address().port;
});

after(async () => {
  if (server) {
    await new Promise(function (resolve) {
      server.close(resolve);
    });
  }
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  if (memoryMongo) {
    await memoryMongo.stop();
  }
});

// Before each test: wipe the data so tests do not affect each other.
beforeEach(async () => {
  await Product.deleteMany({});
  await Variant.deleteMany({});
  await Order.deleteMany({});
  await PaymentTransaction.deleteMany({});
});

/* ---------- Authentication and authorization ---------- */

test("Missing token returns 401, a CUSTOMER token returns 403", async () => {
  const noToken = await sendRequest("GET", "/admin/products", undefined, null);
  assert.equal(noToken.status, 401);

  const badToken = await sendRequest("GET", "/admin/orders", undefined, "token.sai.roi");
  assert.equal(badToken.status, 401);

  const customer = await sendRequest("GET", "/admin/products", undefined, customerToken);
  assert.equal(customer.status, 403);
  assert.equal(customer.body.code, "FORBIDDEN");

  const customerCreate = await sendRequest("POST", "/products", buildProductData(), customerToken);
  assert.equal(customerCreate.status, 403);
});

/* ---------- Products ---------- */

test("Creating a product with variants returns 201 and the price looks like { amount, currency }", async () => {
  const result = await sendRequest("POST", "/products", buildProductData());

  assert.equal(result.status, 201);
  assert.equal(result.body.name, "Classic Tee");
  assert.equal(result.body.isArchived, false);
  assert.equal(result.body.variants.length, 1);
  assert.deepEqual(result.body.variants[0].price, { amount: 19.99, currency: "USD" });
  assert.equal(result.body.variants[0].stock, 10);
});

test("Best sellers rank delivered units across variants and exclude unfulfilled or returned orders", async () => {
  const alpha = await sendRequest("POST", "/products", buildProductData({
    name: "Alpha", variants: [buildVariantData("A1", 5), buildVariantData("A2", 5)],
  }));
  const beta = await sendRequest("POST", "/products", buildProductData({
    name: "Beta", variants: [buildVariantData("B1", 3)],
  }));
  const other = await sendRequest("POST", "/products", buildProductData());
  await createOrderInDatabase({ variantId: alpha.body.variants[0].id, quantity: 2, status: "DELIVERED" });
  await createOrderInDatabase({ variantId: alpha.body.variants[1].id, quantity: 2, status: "DELIVERED" });
  await createOrderInDatabase({ variantId: beta.body.variants[0].id, quantity: 3, status: "DELIVERED" });
  await createOrderInDatabase({ variantId: beta.body.variants[0].id, quantity: 8, status: "RETURNED" });
  await createOrderInDatabase({ variantId: other.body.variants[0].id, quantity: 9, status: "PENDING" });
  const result = await sendRequest("GET", "/products?sort=best_selling", undefined, null);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.items.map(product => product.name), ["Alpha", "Beta"]);
});

test("Creating a product with invalid data returns 400 with the list of wrong fields", async () => {
  const wrongData = {
    name: "",
    category: "x",
    variants: [
      { sku: "A", attributes: {}, price: { amount: -1, currency: "USD" }, stock: -2 },
    ],
  };
  const result = await sendRequest("POST", "/products", wrongData);

  assert.equal(result.status, 400);
  assert.equal(result.body.code, "VALIDATION_FAILED");

  const wrongFields = [];
  for (const detail of result.body.details) {
    wrongFields.push(detail.field);
  }
  assert.ok(wrongFields.includes("name"));
  assert.ok(wrongFields.includes("variants[0].price.amount"));
  assert.ok(wrongFields.includes("variants[0].stock"));
});

test("A duplicate SKU returns 409 and does not leave an extra product behind", async () => {
  const first = await sendRequest("POST", "/products", buildProductData());
  assert.equal(first.status, 201);

  // Same SKU as one already in the database.
  const second = await sendRequest("POST", "/products", buildProductData({ name: "Other" }));
  assert.equal(second.status, 409);
  assert.equal(second.body.code, "DUPLICATE_SKU");
  assert.equal(await Product.countDocuments(), 1);

  // Duplicate inside the same request.
  const duplicateInsideRequest = buildProductData({
    variants: [buildVariantData("S1", 1), buildVariantData("S1", 1)],
  });
  const third = await sendRequest("POST", "/products", duplicateInsideRequest);
  assert.equal(third.status, 409);
});

test("Product list: paging, search by name, filter by archived", async () => {
  await sendRequest("POST", "/products", buildProductData({ name: "Red Shirt", variants: [] }));
  await sendRequest("POST", "/products", buildProductData({ name: "Blue Mouse", variants: [] }));
  const oldCap = await sendRequest("POST", "/products", buildProductData({ name: "Old Cap", variants: [] }));
  await sendRequest("PATCH", "/products/" + oldCap.body.id, { isArchived: true });

  const allProducts = await sendRequest("GET", "/admin/products");
  assert.equal(allProducts.body.total, 3);

  const searchMouse = await sendRequest("GET", "/admin/products?q=mouse");
  assert.equal(searchMouse.body.items[0].name, "Blue Mouse");

  // Special characters must be treated as plain text, so no product matches.
  const searchSpecialCharacters = await sendRequest("GET", "/admin/products?q=.*");
  assert.equal(searchSpecialCharacters.body.total, 0);

  const archivedOnly = await sendRequest("GET", "/admin/products?isArchived=true");
  assert.equal(archivedOnly.body.total, 1);

  const notArchived = await sendRequest("GET", "/admin/products?isArchived=false");
  assert.equal(notArchived.body.total, 2);

  const secondPage = await sendRequest("GET", "/admin/products?page=2&limit=2");
  assert.equal(secondPage.body.items.length, 1);

  const wrongLimit = await sendRequest("GET", "/admin/products?limit=0");
  assert.equal(wrongLimit.status, 400);

  const wrongArchivedValue = await sendRequest("GET", "/admin/products?isArchived=maybe");
  assert.equal(wrongArchivedValue.status, 400);
});

test("Updating a product: price and stock cannot be changed, an invalid or unknown id returns an error", async () => {
  const created = await sendRequest("POST", "/products", buildProductData());
  const productId = created.body.id;

  const rename = await sendRequest("PATCH", "/products/" + productId, {
    name: "Renamed",
    images: ["https://img.test/a.png"],
  });
  assert.equal(rename.status, 200);
  assert.equal(rename.body.name, "Renamed");
  assert.equal(rename.body.variants[0].stock, 10); // the variants are not changed

  const tryChangePrice = await sendRequest("PATCH", "/products/" + productId, { price: 5 });
  assert.equal(tryChangePrice.status, 400);

  const emptyBody = await sendRequest("PATCH", "/products/" + productId, {});
  assert.equal(emptyBody.status, 400);

  const randomId = new mongoose.Types.ObjectId();
  const notFound = await sendRequest("PATCH", "/products/" + randomId, { name: "x" });
  assert.equal(notFound.status, 404);

  const invalidId = await sendRequest("PATCH", "/products/khong-phai-id", { name: "x" });
  assert.equal(invalidId.status, 400);
});

test("Deleting a product that was never ordered returns 204 and deletes its variants too", async () => {
  const created = await sendRequest("POST", "/products", buildProductData());

  const deleted = await sendRequest("DELETE", "/products/" + created.body.id);
  assert.equal(deleted.status, 204);
  assert.equal(await Product.countDocuments(), 0);
  assert.equal(await Variant.countDocuments(), 0);

  const deleteAgain = await sendRequest("DELETE", "/products/" + created.body.id);
  assert.equal(deleteAgain.status, 404);
});

test("Deleting a product that was ordered before returns 200 and only archives it", async () => {
  const created = await sendRequest("POST", "/products", buildProductData());
  const variantId = created.body.variants[0].id;
  await createOrderInDatabase({ variantId: variantId });

  const result = await sendRequest("DELETE", "/products/" + created.body.id);
  assert.equal(result.status, 200);
  assert.equal(result.body.isArchived, true);

  const variantInDatabase = await Variant.findById(variantId);
  assert.equal(variantInDatabase.isArchived, true);
  assert.equal(await Product.countDocuments(), 1);
});

/* ---------- Variants and stock ---------- */

test("Adding, updating and deleting variants", async () => {
  const created = await sendRequest("POST", "/products", buildProductData());
  const productId = created.body.id;

  // Add a new variant.
  const newVariantData = {
    sku: "TEE-L",
    attributes: { size: "L" },
    price: { amount: 21, currency: "USD" },
    stock: 5,
  };
  const added = await sendRequest("POST", "/products/" + productId + "/variants", newVariantData);
  assert.equal(added.status, 201);
  const variantId = added.body.id;

  // Adding a variant with a duplicate SKU is rejected.
  const duplicate = await sendRequest("POST", "/products/" + productId + "/variants", newVariantData);
  assert.equal(duplicate.status, 409);

  const list = await sendRequest("GET", "/products/" + productId + "/variants");
  assert.equal(list.body.length, 2);

  // Update the price and archive the variant; stock does not change.
  const variantUrl = "/products/" + productId + "/variants/" + variantId;
  const updated = await sendRequest("PATCH", variantUrl, {
    price: { amount: 25.5, currency: "USD" },
    isArchived: true,
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.price.amount, 25.5);
  assert.equal(updated.body.stock, 5);

  // Stock cannot be changed at this endpoint.
  const tryChangeStock = await sendRequest("PATCH", variantUrl, { stock: 99 });
  assert.equal(tryChangeStock.status, 400);

  // Changing the SKU to the SKU of another variant is rejected.
  const tryDuplicateSku = await sendRequest("PATCH", variantUrl, { sku: "TEE-M" });
  assert.equal(tryDuplicateSku.status, 409);

  // Delete a variant that has never been ordered.
  const deleted = await sendRequest("DELETE", variantUrl);
  assert.equal(deleted.status, 204);
  const listAfterDelete = await sendRequest("GET", "/products/" + productId + "/variants");
  assert.equal(listAfterDelete.body.length, 1);
});

test("Deleting a variant that was ordered before returns 200 and only archives it", async () => {
  const created = await sendRequest("POST", "/products", buildProductData());
  const variantId = created.body.variants[0].id;
  await createOrderInDatabase({ variantId: variantId });

  const result = await sendRequest("DELETE", "/products/" + created.body.id + "/variants/" + variantId);
  assert.equal(result.status, 200);
  assert.equal(result.body.isArchived, true);
});

test("Stock: set a new number, add or subtract, never negative, exactly one field must be sent", async () => {
  const created = await sendRequest("POST", "/products", buildProductData());
  const variantId = created.body.variants[0].id;
  const stockUrl = "/products/" + created.body.id + "/variants/" + variantId + "/stock";

  const setStock = await sendRequest("PATCH", stockUrl, { stock: 40 });
  assert.equal(setStock.body.stock, 40);

  const subtract = await sendRequest("PATCH", stockUrl, { adjustment: -15 });
  assert.equal(subtract.body.stock, 25);

  const add = await sendRequest("PATCH", stockUrl, { adjustment: 5 });
  assert.equal(add.body.stock, 30);

  // Subtracting more than the current stock (30) is rejected and stock stays the same.
  const subtractTooMuch = await sendRequest("PATCH", stockUrl, { adjustment: -31 });
  assert.equal(subtractTooMuch.status, 409);
  assert.equal(subtractTooMuch.body.code, "INSUFFICIENT_STOCK");
  const variantInDatabase = await Variant.findById(variantId);
  assert.equal(variantInDatabase.stock, 30);

  // Invalid ways of sending the request.
  assert.equal((await sendRequest("PATCH", stockUrl, { stock: 1, adjustment: 1 })).status, 400);
  assert.equal((await sendRequest("PATCH", stockUrl, {})).status, 400);
  assert.equal((await sendRequest("PATCH", stockUrl, { stock: -1 })).status, 400);
  assert.equal((await sendRequest("PATCH", stockUrl, { adjustment: 1.5 })).status, 400);

  // A variant that does not exist.
  const randomId = new mongoose.Types.ObjectId();
  const missingUrl = "/products/" + created.body.id + "/variants/" + randomId + "/stock";
  assert.equal((await sendRequest("PATCH", missingUrl, { stock: 1 })).status, 404);
});

test("Many stock subtractions at the same time never make stock negative", async () => {
  const created = await sendRequest("POST", "/products", buildProductData());
  const variantId = created.body.variants[0].id;
  const stockUrl = "/products/" + created.body.id + "/variants/" + variantId + "/stock";

  // Stock is 10. Send 5 requests at the same time, each subtracting 4.
  const requests = [];
  for (let count = 0; count < 5; count++) {
    requests.push(sendRequest("PATCH", stockUrl, { adjustment: -4 }));
  }
  const results = await Promise.all(requests);

  let successCount = 0;
  for (const result of results) {
    if (result.status === 200) {
      successCount = successCount + 1;
    }
  }
  assert.equal(successCount, 2); // only 2 subtractions succeed (2 x 4 = 8), 2 are left
  const variantInDatabase = await Variant.findById(variantId);
  assert.equal(variantInDatabase.stock, 2);
});

/* ---------- Orders ---------- */

test("Order list: filter by status and date, paging, includes the payment status", async () => {
  const created = await sendRequest("POST", "/products", buildProductData());
  const variantId = created.body.variants[0].id;

  const paidOrder = await createOrderInDatabase({ variantId: variantId, paymentStatus: "SUCCESS" });
  await createOrderInDatabase({ variantId: variantId, paymentStatus: "FAILED" });
  await createOrderInDatabase({ variantId: variantId, paymentStatus: null, status: "SHIPPED" });

  const allOrders = await sendRequest("GET", "/admin/orders");
  assert.equal(allOrders.body.total, 3);

  // Check the payment status of each order.
  let paidOrderPaymentStatus = null;
  let foundFailedPayment = false;
  for (const order of allOrders.body.items) {
    if (order.id === String(paidOrder._id)) {
      paidOrderPaymentStatus = order.paymentStatus;
    }
    if (order.paymentStatus === "FAILED") {
      foundFailedPayment = true;
    }
  }
  assert.equal(paidOrderPaymentStatus, "SUCCESS");
  assert.equal(foundFailedPayment, true);

  const shippedOnly = await sendRequest("GET", "/admin/orders?status=SHIPPED");
  assert.equal(shippedOnly.body.total, 1);

  const wrongStatus = await sendRequest("GET", "/admin/orders?status=WRONG");
  assert.equal(wrongStatus.status, 400);

  const oldDates = await sendRequest("GET", "/admin/orders?startDate=2020-01-01&endDate=2020-12-31");
  assert.equal(oldDates.body.total, 0);

  const today = new Date().toISOString().slice(0, 10);
  const todayOrders = await sendRequest("GET", "/admin/orders?startDate=" + today + "&endDate=" + today);
  assert.equal(todayOrders.body.total, 3);

  const wrongDate = await sendRequest("GET", "/admin/orders?startDate=13-13-2020");
  assert.equal(wrongDate.status, 400);

  const secondPage = await sendRequest("GET", "/admin/orders?page=2&limit=2");
  assert.equal(secondPage.body.items.length, 1);
});

test("Order detail: has unit price and line total for each item, an unknown id returns 404", async () => {
  const created = await sendRequest("POST", "/products", buildProductData());
  const order = await createOrderInDatabase({
    variantId: created.body.variants[0].id,
    quantity: 3,
  });

  const result = await sendRequest("GET", "/admin/orders/" + order._id);
  assert.equal(result.status, 200);
  assert.equal(result.body.items[0].quantity, 3);
  assert.equal(result.body.items[0].unitPrice.amount, 19.99);
  assert.equal(result.body.items[0].lineTotal.amount, 59.97);
  assert.equal(result.body.deliveryInfo.address, "HCM");

  const randomId = new mongoose.Types.ObjectId();
  assert.equal((await sendRequest("GET", "/admin/orders/" + randomId)).status, 404);
  assert.equal((await sendRequest("GET", "/admin/orders/zzz")).status, 400);
});

test("Shipping: payment must succeed, statuses follow PENDING -> CONFIRMED -> SHIPPED -> DELIVERED", async () => {
  const created = await sendRequest("POST", "/products", buildProductData());
  const variantId = created.body.variants[0].id;

  // An order with a failed payment cannot be shipped.
  const unpaidOrder = await createOrderInDatabase({ variantId: variantId, paymentStatus: "FAILED" });
  const shipUnpaid = await sendRequest("PATCH", "/admin/orders/" + unpaidOrder._id + "/status", {
    status: "CONFIRMED",
  });
  assert.equal(shipUnpaid.status, 409);
  assert.equal(shipUnpaid.body.code, "PAYMENT_NOT_CONFIRMED");

  // A paid order.
  const paidOrder = await createOrderInDatabase({ variantId: variantId, paymentStatus: "SUCCESS" });
  const statusUrl = "/admin/orders/" + paidOrder._id + "/status";

  // It is not allowed to jump straight from PENDING to DELIVERED.
  const skipStep = await sendRequest("PATCH", statusUrl, { status: "DELIVERED" });
  assert.equal(skipStep.body.code, "INVALID_STATUS_TRANSITION");

  const skipApproval = await sendRequest("PATCH", statusUrl, { status: "SHIPPED" });
  assert.equal(skipApproval.body.code, "INVALID_STATUS_TRANSITION");
  assert.equal((await sendRequest("PATCH", statusUrl, { status: "CONFIRMED" })).status, 200);
  const shipped = await sendRequest("PATCH", statusUrl, { status: "SHIPPED" });
  assert.equal(shipped.status, 200);
  assert.equal(shipped.body.status, "SHIPPED");

  // Shipping again is rejected.
  const shipAgain = await sendRequest("PATCH", statusUrl, { status: "SHIPPED" });
  assert.equal(shipAgain.body.code, "INVALID_STATUS_TRANSITION");

  const delivered = await sendRequest("PATCH", statusUrl, { status: "DELIVERED" });
  assert.equal(delivered.body.status, "DELIVERED");

  // This endpoint is not used to cancel orders, and the status field is required.
  const tryCancel = await sendRequest("PATCH", statusUrl, { status: "CANCELLED" });
  assert.equal(tryCancel.status, 400);
  const missingStatus = await sendRequest("PATCH", statusUrl, {});
  assert.equal(missingStatus.status, 400);
});

test("COD shipping: can ship without prior payment, saves carrier/tracking/timeline, and collects payment on DELIVERED", async () => {
  const created = await sendRequest("POST", "/products", buildProductData());
  const variantId = created.body.variants[0].id;

  const codOrder = await createOrderInDatabase({
    variantId: variantId,
    paymentMethod: "COD",
    paymentStatus: null,
  });
  const statusUrl = "/admin/orders/" + codOrder._id + "/status";

  // Validation error when carrier is not a string
  const badCarrier = await sendRequest("PATCH", statusUrl, { status: "SHIPPED", carrier: 12345 });
  assert.equal(badCarrier.status, 400);

  assert.equal((await sendRequest("PATCH", statusUrl, { status: "CONFIRMED" })).status, 200);
  const shipped = await sendRequest("PATCH", statusUrl, {
    status: "SHIPPED",
    carrier: "GHN",
    trackingCode: "GHN-992211",
    note: "Inspect outer box before payment",
  });
  assert.equal(shipped.status, 200);
  assert.equal(shipped.body.status, "SHIPPED");
  assert.equal(shipped.body.paymentMethod, "COD");
  assert.equal(shipped.body.paymentStatus, "PENDING");
  assert.equal(shipped.body.shipment.carrier, "GHN");
  assert.equal(shipped.body.shipment.trackingCode, "GHN-992211");
  assert.equal(shipped.body.shipment.note, "Inspect outer box before payment");
  assert.ok(shipped.body.shipment.shippedAt);
  assert.equal(shipped.body.statusHistory.length, 3);
  assert.equal(shipped.body.statusHistory[0].status, "PENDING");
  assert.equal(shipped.body.statusHistory[2].status, "SHIPPED");

  // Marking DELIVERED automatically records COD payment collection as SUCCESS
  const delivered = await sendRequest("PATCH", statusUrl, { status: "DELIVERED" });
  assert.equal(delivered.status, 200);
  assert.equal(delivered.body.status, "DELIVERED");
  assert.equal(delivered.body.paymentStatus, "SUCCESS");
  assert.ok(delivered.body.shipment.deliveredAt);
  assert.equal(delivered.body.statusHistory.length, 4);
  assert.equal(delivered.body.statusHistory[3].status, "DELIVERED");

  // Re-fetching order detail confirms persisted SUCCESS payment status & timeline
  const refetched = await sendRequest("GET", "/admin/orders/" + codOrder._id);
  assert.equal(refetched.status, 200);
  assert.equal(refetched.body.paymentStatus, "SUCCESS");
  assert.equal(refetched.body.shipment.trackingCode, "GHN-992211");
});

test("Cancelling a PENDING order: restores stock and saves the reason; it cannot be cancelled twice, and a delivered order cannot be cancelled", async () => {
  const created = await sendRequest("POST", "/products", buildProductData());
  const variantId = created.body.variants[0].id;

  // Simulation: the order already took 2 items, so stock went from 10 to 8.
  await Variant.updateOne({ _id: variantId }, { stock: 8 });
  const order = await createOrderInDatabase({ variantId: variantId, quantity: 2 });

  const cancelled = await sendRequest("POST", "/admin/orders/" + order._id + "/cancel", {
    reason: "Customer changed their mind",
  });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.status, "CANCELLED");
  assert.equal(cancelled.body.cancelReason, "Customer changed their mind");
  const stockAfterCancel = await Variant.findById(variantId);
  assert.equal(stockAfterCancel.stock, 10); // the 2 items were put back

  // Cancelling a second time is rejected and no more stock is put back.
  const cancelAgain = await sendRequest("POST", "/admin/orders/" + order._id + "/cancel", {});
  assert.equal(cancelAgain.status, 409);
  assert.equal(cancelAgain.body.code, "ORDER_NOT_CANCELLABLE");
  const stockAfterSecondCancel = await Variant.findById(variantId);
  assert.equal(stockAfterSecondCancel.stock, 10);

  // A delivered order cannot be cancelled.
  const deliveredOrder = await createOrderInDatabase({ variantId: variantId, status: "DELIVERED" });
  const cancelDelivered = await sendRequest("POST", "/admin/orders/" + deliveredOrder._id + "/cancel");
  assert.equal(cancelDelivered.body.code, "ORDER_NOT_CANCELLABLE");

  // An order that does not exist, and a reason of the wrong type.
  const randomId = new mongoose.Types.ObjectId();
  assert.equal((await sendRequest("POST", "/admin/orders/" + randomId + "/cancel")).status, 404);
  const wrongReason = await sendRequest("POST", "/admin/orders/" + order._id + "/cancel", { reason: 5 });
  assert.equal(wrongReason.status, 400);
});

test("Several people cancelling the same order at the same time restore stock only once", async () => {
  const created = await sendRequest("POST", "/products", buildProductData());
  const variantId = created.body.variants[0].id;
  await Variant.updateOne({ _id: variantId }, { stock: 0 });
  const order = await createOrderInDatabase({ variantId: variantId, quantity: 4 });

  const requests = [];
  for (let count = 0; count < 3; count++) {
    requests.push(sendRequest("POST", "/admin/orders/" + order._id + "/cancel", {}));
  }
  const results = await Promise.all(requests);

  let successCount = 0;
  for (const result of results) {
    if (result.status === 200) {
      successCount = successCount + 1;
    }
  }
  assert.equal(successCount, 1);
  const variantInDatabase = await Variant.findById(variantId);
  assert.equal(variantInDatabase.stock, 4); // the 4 items are put back only once
});

test("Broken JSON in the request returns 400", async () => {
  const response = await fetch(serverUrl + "/api/v1/products", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + adminToken },
    body: "{json-hong",
  });
  assert.equal(response.status, 400);
});

test("Refusing a discounted COD shipment defers restock until receipt and safely retries an interrupted return", async (t) => {
  const couponService = require("../../backend/coupons/services/couponService");
  const { Coupon } = require("../../backend/coupons/models/Coupon");
  const tokenForCustomer = () => jsonwebtoken.sign(
    { sub: String(new mongoose.Types.ObjectId()), role: "CUSTOMER" }, process.env.JWT_SECRET
  );
  const owner = tokenForCustomer();
  const other = tokenForCustomer();
  const product = await sendRequest("POST", "/products", buildProductData());
  const variantId = product.body.variants[0].id;
  await sendRequest("POST", "/admin/coupons", { code: "RETURN10", discountType: "PERCENT", discountValue: 10 });
  const unavailable = await sendRequest("POST", "/checkout", {
    items: [{ variantId, quantity: 11 }], paymentMethod: "COD",
    shippingAddress: { name: "Customer", phone: "0900000000", address: "HCM" },
  }, owner);
  assert.equal(unavailable.status, 409);
  assert.equal(unavailable.body.code, "INSUFFICIENT_STOCK");
  const checkout = await sendRequest("POST", "/checkout", {
    items: [{ variantId, quantity: 2 }], couponCode: "return10", paymentMethod: "COD",
    shippingAddress: { name: "Customer", phone: "0900000000", address: "HCM" },
  }, owner);
  assert.equal(checkout.status, 200);
  assert.equal(checkout.body.totalAmount.amount, 35.98);
  const id = checkout.body.orderId;
  const statusUrl = "/admin/orders/" + id + "/status";
  await sendRequest("PATCH", statusUrl, { status: "CONFIRMED" });
  assert.equal((await sendRequest("POST", "/orders/" + id + "/cancel", {}, owner)).status, 409);
  await sendRequest("PATCH", statusUrl, { status: "SHIPPED", carrier: "GHN", trackingCode: "GHN-12345" });
  for (const lookup of ["GHN-12345", "#" + id.slice(-6).toUpperCase(), id]) {
    const url = "/orders?lookup=" + encodeURIComponent(lookup);
    assert.equal((await sendRequest("GET", url, undefined, owner)).body.items[0].id, id);
    assert.equal((await sendRequest("GET", url, undefined, other)).body.items.length, 0);
  }
  const refuseUrl = "/orders/" + id + "/refuse";
  assert.equal((await sendRequest("POST", refuseUrl, { reason: "Damaged parcel" }, other)).status, 404);
  assert.equal((await sendRequest("POST", refuseUrl, { reason: " " }, owner)).status, 400);
  const refused = await sendRequest("POST", refuseUrl, { reason: "Damaged parcel" }, owner);
  assert.equal(refused.body.statusHistory.at(-1).actorRole, "CUSTOMER");
  assert.equal((await sendRequest("PATCH", statusUrl, { status: "DELIVERED" })).status, 409);
  assert.equal((await Variant.findById(variantId)).stock, 8);
  assert.equal((await Coupon.findOne({ code: "RETURN10" })).usedCount, 1);

  const interrupted = t.mock.method(couponService, "releaseCouponUse", async () => { throw new Error("test interruption"); });
  assert.equal((await sendRequest("PATCH", statusUrl, { status: "RETURNED" })).status, 500);
  interrupted.mock.restore();
  const [detail, admin] = await Promise.all([
    sendRequest("GET", "/orders/" + id, undefined, owner), sendRequest("GET", "/admin/orders/" + id),
  ]);
  assert.equal(detail.body.status, "RETURNED");
  assert.equal(detail.body.totalAmount.amount, admin.body.totalAmount.amount);
  assert.deepEqual(detail.body.statusHistory, admin.body.statusHistory);
  assert.equal((await Variant.findById(variantId)).stock, 10);
  assert.equal((await Coupon.findOne({ code: "RETURN10" })).usedCount, 0);
  assert.equal(await PaymentTransaction.countDocuments({ orderId: id }), 0);
});

test("A customer can report a delivered parcel as not received and the admin sees it", async () => {
  const product = (await sendRequest("POST", "/products", buildProductData())).body;
  const order = await createOrderInDatabase({ variantId: product.variants[0].id, status: "DELIVERED" });
  const owner = jsonwebtoken.sign({ sub: String(order.userId), role: "CUSTOMER" }, process.env.JWT_SECRET);
  const url = "/orders/" + order.id;
  const reportResponse = await sendRequest("POST", url + "/report-not-received", { note: "Nothing at my door" }, owner);
  assert.equal(reportResponse.status, 200);
  const customerDetail = (await sendRequest("GET", url, undefined, owner)).body;
  assert.equal(customerDetail.status, "DELIVERY_FAILED");
  assert.equal(customerDetail.notReceivedReport.note, "Nothing at my door");
  const adminDetail = (await sendRequest("GET", "/admin/orders/" + order.id)).body;
  assert.equal(adminDetail.status, "DELIVERY_FAILED");
  assert.equal(adminDetail.notReceivedReport.note, "Nothing at my door");
  const secondResponse = await sendRequest("POST", url + "/report-not-received", { note: "Again" }, owner);
  assert.equal(secondResponse.status, 200);
  assert.equal(secondResponse.body.note, "Nothing at my door");
  const redeliverResponse = await sendRequest("PATCH", "/admin/orders/" + order.id + "/status", { status: "DELIVERED" });
  assert.equal(redeliverResponse.status, 200);
  const redeliveredDetail = (await sendRequest("GET", url, undefined, owner)).body;
  assert.equal(redeliveredDetail.status, "DELIVERED");
  assert.equal(redeliveredDetail.notReceivedReport, null);
  const confirmResponse = await sendRequest("POST", url + "/confirm-received", {}, owner);
  assert.equal(confirmResponse.status, 200);
});

test("Receipt photos stay with the order and only product stars affect the public rating", async () => {
  const product = (await sendRequest("POST", "/products", buildProductData())).body;
  const order = await createOrderInDatabase({ variantId: product.variants[0].id, status: "DELIVERED" });
  const owner = jsonwebtoken.sign({ sub: String(order.userId), role: "CUSTOMER" }, process.env.JWT_SECRET);
  const url = "/orders/" + order.id;
  const original = (await sendRequest("GET", "/products/" + product.id)).body;
  assert.equal(original.rating, null);
  const photoBuffer = await requireFromBackend("sharp")({ create: {
    width: 4, height: 4, channels: 3, background: "white",
  } }).png().toBuffer();
  const photo = "data:image/png;base64," + photoBuffer.toString("base64");
  const body = { productId: product.id, stars: 4, photo, comment: "Verified buyer" };
  assert.equal((await sendRequest("POST", url + "/reviews", body, owner)).status, 409);
  assert.equal((await sendRequest("POST", url + "/confirm-received", { deliveryRating: 2, photo }, owner)).status, 200);
  const details = (await sendRequest("GET", url, undefined, owner)).body;
  assert.equal(details.status, "COMPLETED");
  assert.equal(details.receipt.deliveryRating, 2);
  assert.equal(details.receipt.photo, undefined);
  assert.match((await sendRequest("GET", url + "/receipt-photo", undefined, owner)).body.photo, /^data:image\/webp;base64,/);
  const options = (await sendRequest("GET", url + "/review-items", undefined, owner)).body;
  assert.deepEqual(options.items, [{ id: product.id, name: "Classic Tee", stars: null }]);
  const responses = await Promise.all([sendRequest("POST", url + "/reviews", body, owner), sendRequest("POST", url + "/reviews", body, owner)]);
  assert.deepEqual(responses.map(r => r.status).sort(), [201, 409]);
  const detail = (await sendRequest("GET", "/products/" + product.id)).body;
  assert.equal(detail.rating, 4);
  assert.equal(detail.reviewCount, 1);
  const review = (await sendRequest("GET", "/products/" + product.id + "/reviews?stars=4&photo=true")).body.items[0];
  assert.equal(review.orderId, undefined);
  assert.equal(review.hasPhoto, true);
  assert.equal((await sendRequest("PATCH", "/admin/reviews/" + review._id, { reply: "Thanks" })).status, 200);
  assert.equal((await sendRequest("GET", "/products/" + product.id + "/reviews")).body.items[0].reply, "Thanks");
});

test("Legacy paid cancellations remain refund-pending until the store records a single refund", async () => {
  const product = (await sendRequest("POST", "/products", buildProductData())).body;
  const order = await createOrderInDatabase({ variantId: product.variants[0].id, status: "CANCELLED" });
  const url = "/admin/orders/" + order.id;
  assert.equal((await sendRequest("GET", url)).body.paymentStatus, "REFUND_PENDING");
  for (let i = 0; i < 2; i++) assert.equal((await sendRequest("POST", url + "/refund", {})).body.paymentStatus, "REFUNDED");
  assert.equal((await Order.findById(order.id)).statusHistory.filter(row => row.note === "Refund recorded by the store.").length, 1);
});

test("Voucher maximum and per-buyer limit apply at checkout, with the use restored on cancellation", async () => {
  const product = (await sendRequest("POST", "/products", buildProductData())).body;
  const owner = jsonwebtoken.sign({ sub: String(new mongoose.Types.ObjectId()), role: "CUSTOMER" }, process.env.JWT_SECRET);
  const voucher = { code: "CAPANDLIMIT", discountType: "PERCENT", discountValue: 50, maximumDiscount: 2, perCustomerLimit: 1 };
  assert.equal((await sendRequest("POST", "/admin/coupons", voucher)).status, 201);
  const body = { items: [{ variantId: product.variants[0].id, quantity: 1 }], paymentMethod: "COD", couponCode: voucher.code,
    shippingAddress: { name: "Customer", phone: "0900000000", address: "HCM" } };
  const first = await sendRequest("POST", "/checkout", body, owner);
  assert.equal(first.body.totalAmount.amount, 17.99);
  assert.equal((await sendRequest("POST", "/checkout", body, owner)).status, 400);
  assert.equal((await sendRequest("GET", "/coupons/available", undefined, owner)).body.items.some(c => c.code === voucher.code), false);
  assert.equal((await sendRequest("POST", "/orders/" + first.body.orderId + "/cancel", {}, owner)).status, 200);
  assert.equal((await sendRequest("POST", "/checkout", body, owner)).status, 200);
});

test("Customers can read the store's reply to a support ticket", async () => {
  const owner = jsonwebtoken.sign({ sub: String(new mongoose.Types.ObjectId()), role: "CUSTOMER" }, process.env.JWT_SECRET);
  const created = await sendRequest("POST", "/support/tickets", { topic: "Delivery", message: "When will my parcel ship?" }, owner);
  assert.equal(created.status, 201);
  const inbox = (await sendRequest("GET", "/admin/support/tickets")).body;
  assert.equal(inbox.items[0]._id, created.body.id);
  await sendRequest("PATCH", "/admin/support/tickets/" + created.body.id, { reply: "We are packing it now." });
  const response = (await sendRequest("GET", "/support/tickets", undefined, owner)).body;
  assert.equal(response.items[0].reply, "We are packing it now.");
});
