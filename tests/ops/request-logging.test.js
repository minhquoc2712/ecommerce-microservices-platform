// Ops tests (task 5.2): the request log records key events and never leaks secrets.

const { test, before, after, mock } = require("node:test");
const assert = require("node:assert/strict");
const { startTestApp, stopTestApp, createToken, sendRequest } = require("../helpers/testApp");

const LOG_WAIT_MILLISECONDS = 100;
const SECRET_PASSWORD = "SuperSecretPassword123";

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

// Do nothing, used to silence console output.
function doNothing() {
  return undefined;
}

// Wait so the server can finish writing its log lines.
function waitForLogLines() {
  return new Promise(function waitTimer(resolve) {
    setTimeout(resolve, LOG_WAIT_MILLISECONDS);
  });
}

// Put an environment variable back, or remove it if it was not set before.
function restoreEnvironmentVariable(variableName, savedValue) {
  if (savedValue === undefined) {
    delete process.env[variableName];
    return;
  }
  process.env[variableName] = savedValue;
}

// Run the action with request logging turned on and return the printed log lines.
async function captureLogLines(logFormat, action) {
  const savedEnvironment = process.env.NODE_ENV;
  const savedLogFormat = process.env.LOG_FORMAT;

  process.env.NODE_ENV = "development";
  restoreEnvironmentVariable("LOG_FORMAT", logFormat);

  const logSpy = mock.method(console, "log", doNothing);

  try {
    await action();
    await waitForLogLines();

    const logLines = [];
    const spyCalls = logSpy.mock.calls;
    for (const spyCall of spyCalls) {
      logLines.push(String(spyCall.arguments[0]));
    }
    return logLines;
  } finally {
    logSpy.mock.restore();
    restoreEnvironmentVariable("NODE_ENV", savedEnvironment);
    restoreEnvironmentVariable("LOG_FORMAT", savedLogFormat);
  }
}

// Turn JSON log lines into objects.
function parseJsonLogLines(logLines) {
  const entries = [];
  for (const logLine of logLines) {
    const entry = JSON.parse(logLine);
    entries.push(entry);
  }
  return entries;
}

// Find the first log entry with the given method and path, or null.
function findLogEntry(entries, method, urlPath) {
  for (const entry of entries) {
    if (entry.method === method && entry.path === urlPath) {
      return entry;
    }
  }
  return null;
}

test("A failed login is logged with method, path, status and a warn level", async function checkFailedLogin() {
  const logLines = await captureLogLines("json", async function sendFailedLogin() {
    await sendRequest(baseUrl, "POST", "/api/v1/auth/login", null, { email: "nobody@test.com" });
  });

  const entries = parseJsonLogLines(logLines);
  const entry = findLogEntry(entries, "POST", "/api/v1/auth/login");

  assert.notEqual(entry, null);
  assert.equal(entry.status, 401);
  assert.equal(entry.level, "warn");
  assert.equal(typeof entry.durationMs, "number");
  assert.equal(Number.isNaN(Date.parse(entry.timestamp)), false);
});

test("A rejected registration is logged with status 400", async function checkRejectedRegistration() {
  const logLines = await captureLogLines("json", async function sendBadRegistration() {
    await sendRequest(baseUrl, "POST", "/api/v1/auth/register", null, { email: "not-an-email" });
  });

  const entries = parseJsonLogLines(logLines);
  const entry = findLogEntry(entries, "POST", "/api/v1/auth/register");

  assert.notEqual(entry, null);
  assert.equal(entry.status, 400);
  assert.equal(entry.level, "warn");
});

test("A checkout attempt without a token is logged with status 401", async function checkCheckoutWithoutToken() {
  const logLines = await captureLogLines("json", async function sendCheckout() {
    await sendRequest(baseUrl, "POST", "/api/v1/checkout", null, {});
  });

  const entries = parseJsonLogLines(logLines);
  const entry = findLogEntry(entries, "POST", "/api/v1/checkout");

  assert.notEqual(entry, null);
  assert.equal(entry.status, 401);
});

test("A Customer calling an Admin endpoint is logged with status 403", async function checkForbiddenCall() {
  const customerToken = createToken("CUSTOMER");

  const logLines = await captureLogLines("json", async function sendForbiddenCall() {
    await sendRequest(baseUrl, "GET", "/api/v1/admin/orders", customerToken);
  });

  const entries = parseJsonLogLines(logLines);
  const entry = findLogEntry(entries, "GET", "/api/v1/admin/orders");

  assert.notEqual(entry, null);
  assert.equal(entry.status, 403);
  assert.equal(entry.level, "warn");
});

test("Health checks are not written to the log", async function checkHealthNotLogged() {
  const logLines = await captureLogLines("json", async function sendHealthChecks() {
    await sendRequest(baseUrl, "GET", "/health", null);
    await sendRequest(baseUrl, "GET", "/api/v1/health", null);
  });

  assert.equal(logLines.length, 0);
});

test("The log never contains the password or the token sent by the client", async function checkNoSecretsInLog() {
  const customerToken = createToken("CUSTOMER");

  const logLines = await captureLogLines("json", async function sendSecrets() {
    await sendRequest(baseUrl, "POST", "/api/v1/auth/register", null, {
      email: "not-an-email",
      password: SECRET_PASSWORD,
      confirmPassword: "a different password",
    });
    await sendRequest(baseUrl, "GET", "/api/v1/admin/orders", customerToken);
  });

  const allLogText = logLines.join("\n");

  assert.equal(allLogText.length > 0, true);
  assert.equal(allLogText.includes(SECRET_PASSWORD), false);
  assert.equal(allLogText.includes(customerToken), false);
});

test("The plain text log line shows method, path and status", async function checkPlainTextFormat() {
  const logLines = await captureLogLines(undefined, async function sendFailedLogin() {
    await sendRequest(baseUrl, "POST", "/api/v1/auth/login", null, { email: "nobody@test.com" });
  });

  assert.equal(logLines.length, 1);
  assert.equal(logLines[0].includes("POST /api/v1/auth/login -> 401"), true);
});