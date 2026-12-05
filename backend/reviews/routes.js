'use strict';
const express = require('express');
const sharp = require('sharp');
const Review = require('./Review');
const { Order } = require('../orders/models/Order');
const { Variant } = require('../catalog/models/Variant');
const { verifyToken } = require('../auth');
const requireAdmin = require('../common/requireAdmin');
const { ApiError, checkId } = require('../common/http');
const { settleOrder } = require('../orders/services/orderEffects');
const orderService = require('../orders/services/orderService');
const router = express.Router();

async function readPhoto(value) {
  if (value == null || value === '') return undefined;
  if (typeof value !== 'string' || value.length > 2800000 ||
      !/^data:image\/(?:jpeg|png|webp);base64,/.test(value)) {
    throw new ApiError(400, 'INVALID_PHOTO', 'Choose a JPEG, PNG or WebP photo under 2 MB.');
  }
  try {
    const image = sharp(Buffer.from(value.slice(value.indexOf(',') + 1), 'base64'), { limitInputPixels: 24000000 });
    const metadata = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format)) throw new Error();
    return await image.rotate().resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  } catch {
    throw new ApiError(400, 'INVALID_PHOTO', 'This photo could not be opened.');
  }
}

function rating(value) {
  if (!Number.isInteger(value) || value < 1 || value > 5) {
    throw new ApiError(400, 'INVALID_RATING', 'Choose a rating from 1 to 5.');
  }
  return value;
}
function cleanText(value) {
  if (typeof value !== 'string' || value.trim().length > 1500) {
    throw new ApiError(400, 'INVALID_TEXT', 'Use up to 1500 characters.');
  }
  return value.trim();
}
async function ownOrder(req) {
  checkId(req.params.orderId, 'orderId');
  const order = await Order.findOne({ _id: req.params.orderId, userId: req.user.id }).lean();
  if (!order) throw new ApiError(404, 'NOT_FOUND', 'Order not found.');
  return order;
}
async function purchasedProducts(order) {
  const missing = order.items.filter(item => !item.productId).map(item => item.variantId);
  const variants = missing.length ? await Variant.find({ _id: { $in: missing } }, 'productId').lean() : [];
  const lookup = new Map(variants.map(v => [String(v._id), v.productId]));
  const products = new Map();
  for (const item of order.items) {
    const id = item.productId || lookup.get(String(item.variantId));
    if (id) products.set(String(id), { id: String(id), name: item.productName });
  }
  return [...products.values()];
}

router.patch('/orders/:orderId/address', verifyToken, async (req, res) => {
  const order = await ownOrder(req);
  const address = req.body?.address;
  if (typeof address !== 'string' || !address.trim() || address.length > 300)
    throw new ApiError(400, 'INVALID_ADDRESS', 'Enter a delivery address of up to 300 characters.');
  const changed = await Order.updateOne({ _id: order._id, userId: req.user.id, status: 'PENDING' }, {
    $set: { 'deliveryInfo.address': address.trim(), updatedAt: new Date() },
    $push: { statusHistory: { status: 'PENDING', actorRole: 'CUSTOMER', at: new Date(), note: 'Delivery address updated.' } },
  });
  if (!changed.matchedCount) throw new ApiError(409, 'INVALID_STATUS', 'The store has already accepted this order.');
  res.json({ address: address.trim() });
});
router.post('/orders/:orderId/confirm-received', verifyToken, async (req, res) => {
  const order = await ownOrder(req);
  if (order.status === 'COMPLETED') return res.json({ status: order.status });
  if (order.status !== 'DELIVERED') throw new ApiError(409, 'INVALID_STATUS', 'Wait for delivery before confirming receipt.');
  const { photo, deliveryRating } = req.body || {};
  const receipt = { confirmedAt: new Date() };
  if (deliveryRating != null) receipt.deliveryRating = rating(deliveryRating);
  if (photo) { receipt.photo = await readPhoto(photo); receipt.hasPhoto = true; }
  await settleOrder(order);
  const history = order.statusHistory?.length ? [] : orderService.formatStatusHistory(order);
  const changed = await Order.updateOne({ _id: order._id, userId: req.user.id, status: 'DELIVERED' }, {
    $set: { status: 'COMPLETED', receipt, updatedAt: receipt.confirmedAt },
    $push: { statusHistory: { $each: [...history, { status: 'COMPLETED', at: receipt.confirmedAt, actorRole: 'CUSTOMER', note: 'Receipt confirmed by the customer.' }] } },
  });
  if (!changed.modifiedCount) throw new ApiError(409, 'INVALID_STATUS', 'Order changed. Refresh its status.');
  res.json({ status: 'COMPLETED' });
});
// Customer says a delivered parcel never arrived; the order becomes DELIVERY_FAILED
router.post('/orders/:orderId/report-not-received', verifyToken, async (req, res) => {
  const order = await ownOrder(req);
  if (order.status === 'DELIVERY_FAILED' && order.notReceivedReport?.reportedAt) {
    return res.json({ reportedAt: order.notReceivedReport.reportedAt, note: order.notReceivedReport.note || '' });
  }
  if (order.status !== 'DELIVERED') {
    throw new ApiError(409, 'INVALID_STATUS', 'You can only report a missing parcel while the order is marked delivered.');
  }
  const note = cleanText(req.body?.note ?? '');
  const reportedAt = new Date();
  const historyEntries = order.statusHistory?.length ? [] : orderService.formatStatusHistory(order);
  historyEntries.push({
    status: 'DELIVERY_FAILED',
    at: reportedAt,
    actorRole: 'CUSTOMER',
    note: 'Customer reports the parcel has not arrived.',
  });
  const filter = { _id: order._id, userId: req.user.id, status: 'DELIVERED' };
  const update = {
    $set: { status: 'DELIVERY_FAILED', notReceivedReport: { reportedAt, note }, updatedAt: reportedAt },
    $push: { statusHistory: { $each: historyEntries } },
  };
  const changed = await Order.updateOne(filter, update);
  if (!changed.modifiedCount) throw new ApiError(409, 'INVALID_STATUS', 'Order changed. Refresh its status.');
  res.json({ reportedAt, note });
});
router.get('/orders/:orderId/receipt-photo', verifyToken, async (req, res) => {
  checkId(req.params.orderId, 'orderId');
  const filter = { _id: req.params.orderId };
  if (req.user.role !== 'SELLER_ADMIN') filter.userId = req.user.id;
  const delivered = req.query.source === 'store';
  const order = await Order.findOne(filter).select(delivered ? '+deliveryPhoto' : '+receipt.photo');
  const photo = delivered ? order?.deliveryPhoto : order?.receipt?.photo;
  if (!photo) throw new ApiError(404, 'NOT_FOUND', 'Photo not found.');
  res.set('Cache-Control', 'private, no-store').json({ photo: 'data:image/webp;base64,' + photo.toString('base64') });
});
router.get('/orders/:orderId/review-items', verifyToken, async (req, res) => {
  const order = await ownOrder(req);
  if (order.status !== 'COMPLETED') return res.json({ items: [] });
  const [items, existing] = await Promise.all([purchasedProducts(order), Review.find({ orderId: order._id }).select('productId stars').lean()]);
  const ratings = new Map(existing.map(r => [String(r.productId), r.stars]));
  res.json({ items: items.map(item => ({ ...item, stars: ratings.get(item.id) || null })) });
});
router.post('/orders/:orderId/reviews', verifyToken, async (req, res) => {
  const order = await ownOrder(req);
  if (order.status !== 'COMPLETED') throw new ApiError(409, 'RECEIPT_REQUIRED', 'Confirm receipt before reviewing.');
  const { productId, stars, comment = '', photo } = req.body || {};
  checkId(productId, 'productId');
  if (!(await purchasedProducts(order)).some(item => item.id === productId)) {
    throw new ApiError(400, 'NOT_PURCHASED', 'Choose a product from this order.');
  }
  const review = { orderId: order._id, productId, stars: rating(stars), comment: cleanText(comment) };
  if (photo) { review.photo = await readPhoto(photo); review.hasPhoto = true; }
  try {
    await Review.create(review);
  } catch (err) {
    if (err.code === 11000) throw new ApiError(409, 'ALREADY_REVIEWED', 'You have reviewed this product for this order.');
    throw err;
  }
  res.status(201).json({ stars: review.stars });
});
router.get('/products/:productId/reviews', async (req, res) => {
  checkId(req.params.productId, 'productId');
  const filter = { productId: req.params.productId, hidden: { $ne: true } };
  if (req.query.stars) filter.stars = rating(Number(req.query.stars));
  if (req.query.photo === 'true') filter.hasPhoto = true;
  const page = Math.max(1, Math.min(10000, parseInt(req.query.page, 10) || 1));
  const [items, total] = await Promise.all([
    Review.find(filter, 'stars comment hasPhoto reply createdAt').sort({ _id: -1 }).skip((page - 1) * 10).limit(10).lean(),
    Review.countDocuments(filter),
  ]);
  res.json({ items, total, page });
});
router.get('/cdn/reviews/:id', async (req, res) => {
  checkId(req.params.id, 'id');
  const doc = await Review.findById(req.params.id).select('+photo');
  if (!doc?.photo) throw new ApiError(404, 'NOT_FOUND', 'Photo not found.');
  res.type('image/webp').set('Cache-Control', 'public, max-age=86400').send(doc.photo);
});
router.get('/admin/reviews', requireAdmin, async (req, res) => {
  const page = Math.max(1, Math.min(10000, parseInt(req.query.page, 10) || 1));
  const [items, total] = await Promise.all([
    Review.find().populate({ path: 'productId', model: 'Product', select: 'name' }).sort({ _id: -1 }).skip((page - 1) * 20).limit(20).lean(),
    Review.countDocuments(),
  ]);
  res.json({ items, total });
});
router.patch('/admin/reviews/:id', requireAdmin, async (req, res) => {
  checkId(req.params.id, 'id');
  const patch = {};
  if (req.body?.reply !== undefined) patch.reply = cleanText(req.body.reply);
  if (typeof req.body?.hidden === 'boolean') patch.hidden = req.body.hidden;
  if (Object.keys(patch).length === 0) throw new ApiError(400, 'VALIDATION_FAILED', 'Provide reply or hidden.');
  const updated = await Review.updateOne({ _id: req.params.id }, { $set: patch });
  if (!updated.matchedCount) throw new ApiError(404, 'NOT_FOUND', 'Review not found.');
  res.json(patch);
});
// Admin-uploaded gallery photos share the database backup and remain available across container restarts.
const mongoose = require('mongoose');
const { createHash } = require('node:crypto');
const ProductPhoto = mongoose.model('ProductPhoto', new mongoose.Schema({ _id: String, image: Buffer }));
router.post('/admin/product-photos', requireAdmin, async (req, res) => {
  const image = await readPhoto(req.body?.photo);
  if (!image) throw new ApiError(400, 'INVALID_PHOTO', 'Choose a photo.');
  const id = createHash('sha256').update(image).digest('hex');
  await ProductPhoto.updateOne({ _id: id }, { $setOnInsert: { image } }, { upsert: true });
  res.status(201).json({ url: '/api/v1/cdn/products/' + id });
});
router.get('/cdn/products/:id', async (req, res) => {
  const doc = await ProductPhoto.findById(req.params.id);
  if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Photo not found.');
  res.type('image/webp').set('Cache-Control', 'public, max-age=31536000, immutable').send(doc.image);
});
module.exports = { router, readPhoto };

