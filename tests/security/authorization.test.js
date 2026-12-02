// Security tests (task 5.2): a Customer must not reach Admin functions.

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const {
  startTestApp,
  stopTestApp,
  createToken,
  createExpiredToken,
  sendRequest,
} = require("../helpers/testApp");

const EXAMPLE_OBJECT_IDENTIFIER = "64b7f0f2a1b2c3d4e5f60718";

const adminEndpoints = [
  { method: "GET", path: "/api/v1/admin/products" },
  { method: "POST", path: "/api/v1/products" },
  { method: "PATCH", path: "/api/v1/products/" + EXAMPLE_OBJECT_IDENTIFIER },
  { method: "DELETE", path: "/api/v1/products/" + EXAMPLE_OBJECT_IDENTIFIER },
  { method: "GET", path: "/api/v1/products/" + EXAMPLE_OBJECT_IDENTIFIER + "/variants" },
  { method: "POST", path: "/api/v1/products/" + EXAMPLE_OBJECT_IDENTIFIER + "/variants" },
  { method: "PATCH", path: "/api/v1/products/" + EXAMPLE_OBJECT_IDENTIFIER + "/variants/" + EXAMPLE_OBJECT_IDENTIFIER },
  { method: "DELETE", path: "/api/v1/products/" + EXAMPLE_OBJECT_IDENTIFIER + "/variants/" + EXAMPLE_OBJECT_IDENTIFIER },
  { method: "PATCH", path: "/api/v1/products/" + EXAMPLE_OBJECT_IDENTIFIER + "/variants/" + EXAMPLE_OBJECT_IDENTIFIER + "/stock" },
  { method: "GET", path: "/api/v1/admin/orders" },
  { method: "GET", path: "/api/v1/admin/orders/" + EXAMPLE_OBJECT_IDENTIFIER },
  { method: "PATCH", path: "/api/v1/admin/orders/" + EXAMPLE_OBJECT_IDENTIFIER + "/status" },
  { method: "POST", path: "/api/v1/admin/orders/" + EXAMPLE_OBJECT_IDENTIFIER + "/cancel" },
  { method: "GET", path: "/api/v1/admin/coupons" },
  { method: "POST", path: "/api/v1/admin/coupons" },
  { method: "PATCH", path: "/api/v1/admin/coupons/" + EXAMPLE_OBJECT_IDENTIFIER },
  { method: "DELETE", path: "/api/v1/admin/coupons/" + EXAMPLE_OBJECT_IDENTIFIER },
];

const loginRequiredEndpoints = [
  { method: "GET", path: "/api/v1/auth/me" },
  { method: "GET", path: "/api/v1/cart" },
  { method: "POST", path: "/api/v1/cart/items" },
  { method: "POST", path: "/api/v1/checkout" },
  { method: "PATCH", path: "/api/v1/inventory/update" },
  { method: "GET", path: "/api/v1/orders" },
  { method: "POST", path: "/api/v1/payment/confirm" },
  { method: "POST", path: "/api/v1/coupons/validate" },
];

let server;
let baseUrl;

before(async function startServer() {
  const started = await startTestApp();
  server = started.server;
  baseUrl = started.baseUrl;
});

after(async function stopServer() {
  await stopTestApp(server);
});

test("Admin endpoints return 401 when there is no token", async function checkNoToken() {
  for (const endpoint of adminEndpoints) {
    const result = await sendRequest(baseUrl, endpoint.method, endpoint.path, null, {});
    const label = endpoint.method + " " + endpoint.path;
    assert.equal(result.status, 401, label);
    assert.equal(result.body.code, "UNAUTHORIZED", label);
  }
});

test("Admin endpoints return 403 for a CUSTOMER token", async function checkCustomerToken() {
  const customerToken = createToken("CUSTOMER");

  for (const endpoint of adminEndpoints) {
    const result = await sendRequest(baseUrl, endpoint.method, endpoint.path, customerToken, {});
    const label = endpoint.method + " " + endpoint.path;
    assert.equal(result.status, 403, label);
    assert.equal(result.body.code, "FORBIDDEN", label);
  }
});

test("Admin endpoints return 401 for a broken token", async function checkBrokenToken() {
  for (const endpoint of adminEndpoints) {
    const result = await sendRequest(baseUrl, endpoint.method, endpoint.path, "not.a.real.token", {});
    const label = endpoint.method + " " + endpoint.path;
    assert.equal(result.status, 401, label);
  }
});

test("A token that claims SELLER_ADMIN but uses a wrong secret is rejected", async function checkForgedToken() {
  const forgedToken = createToken("SELLER_ADMIN", "some_other_secret");

  for (const endpoint of adminEndpoints) {
    const result = await sendRequest(baseUrl, endpoint.method, endpoint.path, forgedToken, {});
    const label = endpoint.method + " " + endpoint.path;
    assert.equal(result.status, 401, label);
  }
});

test("An expired admin token is rejected with 401", async function checkExpiredToken() {
  const expiredToken = createExpiredToken("SELLER_ADMIN");
  const result = await sendRequest(baseUrl, "GET", "/api/v1/admin/orders", expiredToken);

  assert.equal(result.status, 401);
  assert.equal(result.body.code, "UNAUTHORIZED");
});

test("Login-required endpoints return 401 when there is no token", async function checkLoginRequired() {
  for (const endpoint of loginRequiredEndpoints) {
    const result = await sendRequest(baseUrl, endpoint.method, endpoint.path, null, {});
    const label = endpoint.method + " " + endpoint.path;
    assert.equal(result.status, 401, label);
  }
});

test("A CUSTOMER cannot change inventory directly", async function checkInventoryRole() {
  const customerToken = createToken("CUSTOMER");
  const result = await sendRequest(baseUrl, "PATCH", "/api/v1/inventory/update", customerToken, {});

  assert.equal(result.status, 403);
  assert.equal(result.body.code, "FORBIDDEN");
});