'use strict';

// Entry point of the coupons module (same pattern as the other modules: export "router").
const router = require('./routes/couponRoutes');
const { ensureDemoCoupons } = require('./seedCoupons');

module.exports = { router, ensureDemoCoupons };
