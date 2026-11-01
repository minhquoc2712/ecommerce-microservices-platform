// Middleware list that only lets Seller/Admin users through.
//   - Missing or invalid token -> 401 (verifyToken from the auth module)
//   - Valid token but not SELLER_ADMIN -> 403 (requireRole from the auth module)
//
// Express accepts an array of middleware, so a route can use it like this:
//   router.get("/admin/orders", requireAdmin, handler)

const { verifyToken, requireRole, ROLES } = require("../auth");

const requireAdmin = [verifyToken, requireRole(ROLES.SELLER_ADMIN)];

module.exports = requireAdmin;
