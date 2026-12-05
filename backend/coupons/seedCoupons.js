'use strict';

const { Coupon } = require('./models/Coupon');

const DEMO_COUPONS = [
  { code: 'GEAR50', discountType: 'FIXED', discountValue: 50, minimumOrderAmount: 500 },
  { code: 'LAPTOP100', discountType: 'FIXED', discountValue: 100, minimumOrderAmount: 1500 },
  {
    code: 'WELCOME10',
    description: '10% off your order',
    discountType: 'PERCENT',
    discountValue: 10,
    minimumOrderAmount: 0,
  },
  {
    code: 'SAVE20',
    description: '$20 off orders of $200 or more',
    discountType: 'FIXED',
    discountValue: 20,
    minimumOrderAmount: 200,
  },
];

// Add the demo coupons if they are missing. Existing coupons are never changed.
async function ensureDemoCoupons() {
  for (const demoCoupon of DEMO_COUPONS) {
    const filter = { code: demoCoupon.code };
    const update = { $setOnInsert: demoCoupon };
    await Coupon.updateOne(filter, update, { upsert: true });
  }
}

module.exports = { ensureDemoCoupons, DEMO_COUPONS };
