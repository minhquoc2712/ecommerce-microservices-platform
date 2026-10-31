'use strict';

const checkoutService = require('./services/checkoutService');
const checkoutController = require('./controllers/checkoutController');
const router = require('./routes/checkoutRoutes');

module.exports = {
  checkoutService,
  checkoutController,
  router,
};
