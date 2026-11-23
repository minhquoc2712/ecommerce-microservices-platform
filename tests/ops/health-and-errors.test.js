// Ops tests (task 5.2): health endpoints work and unexpected errors are logged safely.

const { test, before, after, mock } = require("node:test");
const assert = require("node:assert/strict");
const { startTestApp, stopTestApp, sendRequest } = require("../helpers/testApp");
const { errorHandler, ApiError } = require("../../backend/common/http");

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

// Do nothing, used to silence console output and as an unused callback.
function doNothing() {
  return undefined;
}

// Build a small fake Express response that remembers the status and body.
function createFakeResponse() {
  const fakeResponse = { statusCode: null, body: null };

  fakeResponse.status = function setStatus(statusCode) {
    fakeResponse.statusCode = statusCode;
    return fakeResponse;
  };

  fakeResponse.json = function setJson(body) {
    fakeResponse.body = body;
    return fakeResponse;
  };

  return fakeResponse;
}

test("GET /health returns 200 with structured telemetry status and needs no token", async function checkHealth() {
  const result = await sendRequest(baseUrl, "GET", "/health", null);

  assert.equal(result.status, 200);
  assert.ok(["ok", "degraded"].includes(result.body.status));
  assert.ok(result.body.database && typeof result.body.database.status === "string");
  assert.ok(result.body.system && typeof result.body.system.nodeVersion === "string");
});

test("GET /api/v1/health returns 200 with structured telemetry status", async function checkApiHealth() {
  const result = await sendRequest(baseUrl, "GET", "/api/v1/health", null);

  assert.equal(result.status, 200);
  assert.ok(["ok", "degraded"].includes(result.body.status));
  assert.ok(result.body.version);
});

test("A request with broken JSON returns 400 and no stack trace", async function checkBrokenJson() {
  const response = await fetch(baseUrl + "/api/v1/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{ this is not json",
  });
  const bodyText = await response.text();

  assert.equal(response.status, 400);
  assert.equal(bodyText.includes("VALIDATION_FAILED"), true);
  assert.equal(bodyText.includes("node_modules"), false);
});

test("An unexpected error is logged and returns 500 without details", function checkUnexpectedError() {
  const errorLogger = mock.method(console, "error", doNothing);
  const fakeResponse = createFakeResponse();
  const secretError = new Error("database password is hunter2");

  errorHandler(secretError, {}, fakeResponse, doNothing);
  const logCallCount = errorLogger.mock.callCount();
  errorLogger.mock.restore();

  assert.equal(logCallCount, 1);
  assert.equal(fakeResponse.statusCode, 500);
  assert.equal(fakeResponse.body.code, "INTERNAL_ERROR");
  const responseText = JSON.stringify(fakeResponse.body);
  assert.equal(responseText.includes("hunter2"), false);
});

test("An expected ApiError returns its own status and is not logged as a crash", function checkApiError() {
  const errorLogger = mock.method(console, "error", doNothing);
  const fakeResponse = createFakeResponse();
  const notFoundError = new ApiError(404, "NOT_FOUND", "Product not found.");

  errorHandler(notFoundError, {}, fakeResponse, doNothing);
  const logCallCount = errorLogger.mock.callCount();
  errorLogger.mock.restore();

  assert.equal(logCallCount, 0);
  assert.equal(fakeResponse.statusCode, 404);
  assert.equal(fakeResponse.body.code, "NOT_FOUND");
});