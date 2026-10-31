// Middleware that checks whether the caller is a Seller/Admin.
//   - No token or an invalid token  -> 401 error
//   - A token but not an admin      -> 403 error
//
// Assumption: the token is signed by the auth module with JWT_SECRET and contains a "role" field.

const jsonwebtoken = require("jsonwebtoken");
const { ApiError } = require("./http");

function requireAdmin(request, response, next) {
  // The token is in the header, in the form: Authorization: Bearer <token>
  const authorizationHeader = request.headers.authorization || "";
  const headerParts = authorizationHeader.split(" ");
  const scheme = headerParts[0];
  const token = headerParts[1];

  if (scheme !== "Bearer" || !token) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required.");
  }

  // Check the token's signature. If it is wrong or expired, jsonwebtoken throws an error.
  let tokenData;
  try {
    tokenData = jsonwebtoken.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required.");
  }

  // Only the SELLER_ADMIN role may continue.
  if (tokenData.role !== "SELLER_ADMIN") {
    throw new ApiError(403, "FORBIDDEN", "You do not have permission to perform this action.");
  }

  request.user = tokenData;
  next();
}

module.exports = requireAdmin;
