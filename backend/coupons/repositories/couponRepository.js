'use strict';

const { Coupon } = require('../models/Coupon');

// Find one coupon by its code (codes are stored in upper case).
async function findByCode(code) {
  const query = Coupon.findOne({ code: code });
  query.lean();
  const coupon = await query;
  return coupon;
}

// Return one page of coupons, newest first.
async function findPage(numberToSkip, limit) {
  const query = Coupon.find({});
  query.sort({ createdAt: -1, _id: -1 });
  query.skip(numberToSkip);
  query.limit(limit);
  query.lean();
  const coupons = await query;
  return coupons;
}

// Count all coupons (used for paging).
async function countAll() {
  const total = await Coupon.countDocuments({});
  return total;
}

// Save a new coupon and return it as a plain object.
async function create(couponData) {
  const coupon = new Coupon(couponData);
  const savedCoupon = await coupon.save();
  return savedCoupon.toObject();
}

// Change some fields of a coupon. Returns the updated coupon, or null if it does not exist.
async function updateById(couponId, changes) {
  const options = { returnDocument: 'after', runValidators: true };
  const query = Coupon.findByIdAndUpdate(couponId, { $set: changes }, options);
  query.lean();
  const updatedCoupon = await query;
  return updatedCoupon;
}

// Delete a coupon. Returns the deleted coupon, or null if it does not exist.
async function deleteById(couponId) {
  const query = Coupon.findByIdAndDelete(couponId);
  query.lean();
  const deletedCoupon = await query;
  return deletedCoupon;
}

// Add one use to an active coupon, but only if it still has uses left.
// The check and the increase happen in one database command, so two buyers cannot both take the last use.
// Returns the updated coupon, or null when the coupon cannot be used.
async function addOneUseIfAvailable(code) {
  const filter = {
    code: code,
    isActive: true,
    $or: [{ usageLimit: null }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }],
  };
  const options = { returnDocument: 'after' };
  const query = Coupon.findOneAndUpdate(filter, { $inc: { usedCount: 1 } }, options);
  query.lean();
  const updatedCoupon = await query;
  return updatedCoupon;
}

// Give one use back (for example when an order fails or is cancelled). Never goes below zero.
async function giveBackOneUse(code) {
  const filter = { code: code, usedCount: { $gt: 0 } };
  await Coupon.updateOne(filter, { $inc: { usedCount: -1 } });
}

module.exports = {
  findByCode,
  findPage,
  countAll,
  create,
  updateById,
  deleteById,
  addOneUseIfAvailable,
  giveBackOneUse,
};
