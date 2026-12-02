'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const couponRepository = require('../../../coupons/repositories/couponRepository');
const couponService = require('../../../coupons/services/couponService');

// Build a coupon with sensible defaults. Any field can be overridden.
function buildCoupon(overrides) {
  const coupon = {
    code: 'WELCOME10',
    discountType: 'PERCENT',
    discountValue: 10,
    minimumOrderAmount: 0,
    expiresAt: null,
    usageLimit: null,
    usedCount: 0,
    isActive: true,
  };
  return Object.assign(coupon, overrides);
}

// Return true if the error is an INVALID_COUPON error with the given message text inside it.
function isInvalidCouponError(messagePart) {
  return function checkError(error) {
    assert.equal(error.code, 'INVALID_COUPON');
    assert.equal(error.statusCode, 400);
    assert.equal(error.message.includes(messagePart), true);
    return true;
  };
}

test('normalizeCode trims spaces and uses upper case', function checkNormalizeCode() {
  assert.equal(couponService.normalizeCode('  welcome10 '), 'WELCOME10');
  assert.equal(couponService.normalizeCode(undefined), '');
  assert.equal(couponService.normalizeCode(42), '');
});

test('a PERCENT coupon takes the percentage of the subtotal', function checkPercentDiscount() {
  const coupon = buildCoupon({ discountType: 'PERCENT', discountValue: 10 });
  assert.equal(couponService.calculateDiscountCents(coupon, 20050), 2005);
});

test('a PERCENT discount is rounded to whole cents', function checkPercentRounding() {
  const coupon = buildCoupon({ discountType: 'PERCENT', discountValue: 15 });
  // 15% of 33.33 dollars is 4.9995, which rounds to 5.00 dollars.
  assert.equal(couponService.calculateDiscountCents(coupon, 3333), 500);
});

test('a FIXED coupon takes a fixed amount of dollars', function checkFixedDiscount() {
  const coupon = buildCoupon({ discountType: 'FIXED', discountValue: 5 });
  assert.equal(couponService.calculateDiscountCents(coupon, 10000), 500);
});

test('a discount is never bigger than the subtotal', function checkDiscountCap() {
  const coupon = buildCoupon({ discountType: 'FIXED', discountValue: 50 });
  assert.equal(couponService.calculateDiscountCents(coupon, 1999), 1999);
});

test('an inactive coupon is rejected', function checkInactiveCoupon() {
  const coupon = buildCoupon({ isActive: false });
  assert.throws(
    function runCheck() {
      couponService.checkCouponIsUsable(coupon, 10000, new Date());
    },
    isInvalidCouponError('not active')
  );
});

test('an expired coupon is rejected', function checkExpiredCoupon() {
  const coupon = buildCoupon({ expiresAt: new Date('2026-01-01T00:00:00.000Z') });
  assert.throws(
    function runCheck() {
      couponService.checkCouponIsUsable(coupon, 10000, new Date('2026-06-01T00:00:00.000Z'));
    },
    isInvalidCouponError('expired')
  );
});

test('a coupon that is not expired yet is accepted', function checkNotExpiredCoupon() {
  const coupon = buildCoupon({ expiresAt: new Date('2026-12-31T23:59:59.999Z') });
  couponService.checkCouponIsUsable(coupon, 10000, new Date('2026-06-01T00:00:00.000Z'));
});

test('a coupon that used all its uses is rejected', function checkUsageLimit() {
  const coupon = buildCoupon({ usageLimit: 3, usedCount: 3 });
  assert.throws(
    function runCheck() {
      couponService.checkCouponIsUsable(coupon, 10000, new Date());
    },
    isInvalidCouponError('usage limit')
  );
});

test('an order below the minimum amount is rejected and the message shows the minimum', function checkMinimumOrder() {
  const coupon = buildCoupon({ minimumOrderAmount: 200 });
  assert.throws(
    function runCheck() {
      couponService.checkCouponIsUsable(coupon, 19999, new Date());
    },
    isInvalidCouponError('$200.00')
  );
  couponService.checkCouponIsUsable(coupon, 20000, new Date());
});

test('checkCouponForSubtotal returns the coupon and its discount', async function checkFindAndCalculate(testContext) {
  let searchedCode = null;
  testContext.mock.method(couponRepository, 'findByCode', async function fakeFindByCode(code) {
    searchedCode = code;
    return buildCoupon({ discountType: 'FIXED', discountValue: 5 });
  });

  const result = await couponService.checkCouponForSubtotal(' welcome10 ', 10000);

  assert.equal(searchedCode, 'WELCOME10');
  assert.equal(result.coupon.code, 'WELCOME10');
  assert.equal(result.discountCents, 500);
});

test('checkCouponForSubtotal rejects an empty code and an unknown code', async function checkMissingCoupon(testContext) {
  testContext.mock.method(couponRepository, 'findByCode', async function fakeFindByCode() {
    return null;
  });

  await assert.rejects(couponService.checkCouponForSubtotal('   ', 10000), isInvalidCouponError('enter a coupon code'));
  await assert.rejects(couponService.checkCouponForSubtotal('NOPE', 10000), isInvalidCouponError('does not exist'));
});

test('reserveCouponUse throws when the repository has no use left', async function checkReserveFails(testContext) {
  testContext.mock.method(couponRepository, 'addOneUseIfAvailable', async function fakeAddOneUse() {
    return null;
  });

  await assert.rejects(couponService.reserveCouponUse('WELCOME10'), isInvalidCouponError('no longer be used'));
});

test('releaseCouponUse gives one use back, and does nothing without a code', async function checkRelease(testContext) {
  const givenBackCodes = [];
  testContext.mock.method(couponRepository, 'giveBackOneUse', async function fakeGiveBack(code) {
    givenBackCodes.push(code);
  });

  await couponService.releaseCouponUse(null);
  await couponService.releaseCouponUse(undefined);
  await couponService.releaseCouponUse('WELCOME10');

  assert.deepEqual(givenBackCodes, ['WELCOME10']);
});
