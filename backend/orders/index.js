'use strict';

const { customerOrderRouter, adminOrderRouter } = require('./routes/orderRoutes');

module.exports = {
  router: customerOrderRouter,
  customerOrderRouter,
  adminOrderRouter,
};
