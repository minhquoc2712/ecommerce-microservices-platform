// Shared helpers for security and ops tests: run the real backend app on a random port.

const path = require("node:path");

function requireFromBackend(libraryName) {
  const backendFolder = path.join(__dirname, "../../backend");
  const libraryPath = require.resolve(libraryName, { paths: [backendFolder] });
  return require(libraryPath);
}

const jsonwebtoken = requireFromBackend("jsonwebtoken");

// The secret must be set before the backend app is loaded.
const TEST_JWT_SECRET = "security_test_secret";
process.env.JWT_SECRET = TEST_JWT_SECRET;

const backendApp = require("../../backend/index.js");

// Start the backend app and return { server, baseUrl }.
function startTestApp() {
  return new Promise(function waitForServer(resolve) {
    const server = backendApp.listen(0, function onListening() {
      const address = server.address();
      const baseUrl = "http://127.0.0.1:" + address.port;
      resolve({ server: server, baseUrl: baseUrl });
    });
  });
}

// Stop the server started by startTestApp.
function stopTestApp(server) {
  return new Promise(function waitForClose(resolve) {
    server.close(function onClosed() {
      resolve();
    });
  });
}

// Create a signed login token for the given role.
function createToken(role, secret) {
  const payload = { sub: "user-" + role, email: role + "@test.com", role: role };
  const secretToUse = secret || TEST_JWT_SECRET;
  return jsonwebtoken.sign(payload, secretToUse);
}

// Create a token that expired one minute ago.
function createExpiredToken(role) {
  const expiredTime = Math.floor(Date.now() / 1000) - 60;
  const payload = { sub: "user-" + role, email: role + "@test.com", role: role, exp: expiredTime };
  return jsonwebtoken.sign(payload, TEST_JWT_SECRET);
}

// Send one HTTP request and return { status, body }.
async function sendRequest(baseUrl, method, urlPath, token, body) {
  const headers = { "Content-Type": "application/json" };
  if (token) {
    headers.Authorization = "Bearer " + token;
  }

  const requestOptions = { method: method, headers: headers };
  const methodCanHaveBody = method !== "GET" && method !== "HEAD";
  if (body !== undefined && methodCanHaveBody) {
    requestOptions.body = JSON.stringify(body);
  }

  const response = await fetch(baseUrl + urlPath, requestOptions);
  const responseText = await response.text();

  let parsedBody = null;
  if (responseText.length > 0) {
    try {
      parsedBody = JSON.parse(responseText);
    } catch (parseError) {
      parsedBody = responseText;
    }
  }

  return { status: response.status, body: parsedBody };
}

module.exports = {
  startTestApp,
  stopTestApp,
  createToken,
  createExpiredToken,
  sendRequest,
};