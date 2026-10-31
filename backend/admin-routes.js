// This file groups the Seller/Admin routes (product and order management) so they can be attached
// to the Express app with a single line in index.js.

const catalogRoutes = require("./catalog/routes");
const ordersAdminRoutes = require("./orders-admin/routes");
const { errorHandler } = require("./common/http");

// Attach the routes under the /api/v1 path.
function mountAdminRoutes(app) {
  app.use("/api/v1", catalogRoutes);
  app.use("/api/v1", ordersAdminRoutes);
}

module.exports = { mountAdminRoutes, errorHandler };
