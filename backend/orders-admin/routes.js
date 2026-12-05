// APIs for Seller/Admin to process orders.
// Based on docs/task3/openapi-admin.yaml. Mounted under the /api/v1 path.

const express = require("express");
// Models are owned by the team and live in their own files; we reuse them instead of redefining them.
const { Order, ORDER_STATUS } = require("../orders/models/Order");
const { PaymentTransaction } = require("../payment/models/PaymentTransaction");
const orderService = require("../orders/services/orderService");
const { settleOrder } = require("../orders/services/orderEffects");
const { trackingFilter } = require("../orders/repositories/orderRepository");
const { User } = require("../auth/models/User");
const requireAdmin = require("../common/requireAdmin");
const {
  ApiError,
  checkId,
  convertDecimalToMoney,
  createValidationError,
} = require("../common/http");
const { readPaging } = require("../catalog/validators");

const router = express.Router();

const ALL_ORDER_STATUSES = Object.values(ORDER_STATUS);

/* ---------- Helper functions ---------- */

function createNotFoundError() {
  return new ApiError(404, "NOT_FOUND", "Resource not found.");
}

// Round to 2 decimal places (for example 59.970000001 -> 59.97).
function roundToTwoDecimals(number) {
  return Number(number.toFixed(2));
}

// Work out the payment status for many orders at once.
// Rules:
//   - An order with at least one SUCCESS transaction -> SUCCESS
//   - Otherwise use the status of the latest transaction (PENDING or FAILED)
//   - An order with no transactions yet              -> PENDING
// The result is a Map: order id -> payment status.
async function findPaymentStatuses(orderIds) {
  const paymentStatusByOrderId = new Map();
  if (orderIds.length === 0) {
    return paymentStatusByOrderId;
  }

  // Sort newest transactions first, so the first transaction we see for each order is its latest one.
  const transactions = await PaymentTransaction.find({ orderId: { $in: orderIds } }).sort({
    createdAt: -1,
  });

  for (const transaction of transactions) {
    const orderId = String(transaction.orderId);

    if (transaction.status === "SUCCESS") {
      paymentStatusByOrderId.set(orderId, "SUCCESS");
    } else if (!paymentStatusByOrderId.has(orderId)) {
      paymentStatusByOrderId.set(orderId, transaction.status);
    }
  }
  return paymentStatusByOrderId;
}

// Get the payment status of one order from the Map above (PENDING if there is none).
function getPaymentStatus(paymentStatusByOrderId, order) {
  const status = paymentStatusByOrderId.get(String(order._id));
  if (order.refundedAt) return 'REFUNDED';
  if (['CANCELLED', 'RETURNED'].includes(order.status) && status === 'SUCCESS') return 'REFUND_PENDING';
  if (status === undefined) {
    return "PENDING";
  }
  return status;
}

// Look up customer email addresses in a single query for display in Admin Portal.
async function findCustomerEmails(userIds) {
  const emailByUserId = new Map();
  const uniqueIds = [];
  const seen = new Set();
  for (const id of userIds) {
    if (!id) continue;
    const key = String(id);
    if (!seen.has(key)) {
      seen.add(key);
      uniqueIds.push(id);
    }
  }
  if (uniqueIds.length === 0) {
    return emailByUserId;
  }

  const users = await User.find({ _id: { $in: uniqueIds } }, { email: 1 }).lean();
  for (const user of users) {
    emailByUserId.set(String(user._id), user.email);
  }
  return emailByUserId;
}

// Compact JSON of an order (used for the list).
function formatOrderSummary(order, paymentStatus, customerEmail) {
  const rawItems = Array.isArray(order.items) ? order.items : [];
  let itemCount = 0;
  for (const item of rawItems) {
    itemCount += item.quantity || 0;
  }
  return {
    id: String(order._id),
    userId: String(order.userId),
    customerName: (order.deliveryInfo && order.deliveryInfo.name) || null,
    customerPhone: (order.deliveryInfo && order.deliveryInfo.phone) || null,
    customerEmail: customerEmail || null,
    itemCount: itemCount,
    status: order.status,
    paymentMethod: order.paymentMethod || "MOCK_GATEWAY",
    paymentStatus: paymentStatus,
    trackingCode: order.shipment?.trackingCode || null,
    totalAmount: convertDecimalToMoney(order.totalAmount),
    createdAt: order.createdAt,
  };
}

// Full JSON of an order (used for the detail page): adds the delivery address, shipment, timeline and items.
function formatOrderDetail(order, paymentStatus, customerEmail) {
  const result = formatOrderSummary(order, paymentStatus, customerEmail);

  if (order.deliveryInfo) {
    result.deliveryInfo = {
      name: order.deliveryInfo.name,
      phone: order.deliveryInfo.phone,
      address: order.deliveryInfo.address,
    };
  }

  result.items = [];
  for (const item of order.items) {
    const unitPrice = convertDecimalToMoney(item.priceAtPurchase);
    const lineTotalAmount = roundToTwoDecimals(unitPrice.amount * item.quantity);

    result.items.push({
      variantId: String(item.variantId),
      productName: item.productName,
      sku: item.sku,
      attributes: item.attributes || {},
      quantity: item.quantity,
      unitPrice: unitPrice,
      lineTotal: { amount: lineTotalAmount, currency: "USD" },
    });
  }

  // Only orders that used a coupon show the coupon fields.
  if (order.couponCode) {
    result.couponCode = order.couponCode;
    result.discountAmount = convertDecimalToMoney(order.discountAmount);
  }

  result.hasDeliveryPhoto = Boolean(order.hasDeliveryPhoto);
  result.receipt = order.receipt?.confirmedAt ? { hasPhoto: Boolean(order.receipt.hasPhoto), deliveryRating: order.receipt.deliveryRating || null } : null;
  result.notReceivedReport = order.notReceivedReport?.reportedAt ? {
    reportedAt: order.notReceivedReport.reportedAt,
    note: order.notReceivedReport.note || '',
  } : null;
  result.cancelReason = order.cancelReason || null;
  result.shipment = orderService.formatShipment(order.shipment);
  result.statusHistory = orderService.formatStatusHistory(order);
  result.updatedAt = order.updatedAt;
  return result;
}

// Find an order by id together with its payment status and customer email. If not found, throw 404.
async function findOrderOrFail(orderId) {
  checkId(orderId, "orderId");
  const order = await Order.findById(orderId);
  if (!order) {
    throw createNotFoundError();
  }
  await settleOrder(order);
  const [paymentStatusByOrderId, emailByUserId] = await Promise.all([
    findPaymentStatuses([order._id]),
    findCustomerEmails([order.userId]),
  ]);
  const paymentStatus = getPaymentStatus(paymentStatusByOrderId, order);
  const customerEmail = emailByUserId.get(String(order.userId)) || null;
  return { order: order, paymentStatus: paymentStatus, customerEmail: customerEmail };
}

/* ---------- Order list and detail ---------- */

// Order list. Filters: ?status=PENDING&startDate=2026-10-01&endDate=2026-10-31&page=1&limit=20
router.get("/admin/orders", requireAdmin, async (request, response) => {
  const paging = readPaging(request.query);
  const lookup = request.query.lookup;
  if (lookup !== undefined && (typeof lookup !== "string" || lookup.length > 100)) {
    throw createValidationError([{ field: "lookup", issue: "must be text up to 100 characters" }]);
  }
  const filter = trackingFilter(lookup?.trim());
  const details = [];

  // Filter by status.
  if (request.query.status !== undefined) {
    if (ALL_ORDER_STATUSES.includes(request.query.status)) {
      filter.status = request.query.status;
    } else {
      details.push({ field: "status", issue: "must be one of " + ALL_ORDER_STATUSES.join(", ") });
    }
  }

  // Filter by creation date. Dates must look like YYYY-MM-DD.
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const startDate = request.query.startDate;
  const endDate = request.query.endDate;

  if (startDate !== undefined) {
    if (datePattern.test(startDate) && !Number.isNaN(Date.parse(startDate))) {
      filter.createdAt = { $gte: new Date(startDate + "T00:00:00.000Z") };
    } else {
      details.push({ field: "startDate", issue: "must be a date (YYYY-MM-DD)" });
    }
  }
  if (endDate !== undefined) {
    if (datePattern.test(endDate) && !Number.isNaN(Date.parse(endDate))) {
      // Include the whole endDate day (up to 23:59:59).
      const endOfDay = new Date(endDate + "T23:59:59.999Z");
      if (filter.createdAt) {
        filter.createdAt.$lte = endOfDay;
      } else {
        filter.createdAt = { $lte: endOfDay };
      }
    } else {
      details.push({ field: "endDate", issue: "must be a date (YYYY-MM-DD)" });
    }
  }

  if (details.length > 0) {
    throw createValidationError(details);
  }

  const numberToSkip = (paging.page - 1) * paging.limit;
  const orders = await Order.find(filter)
    .sort({ createdAt: -1, _id: -1 }) // newest orders first
    .skip(numberToSkip)
    .limit(paging.limit);
  const total = await Order.countDocuments(filter);

  const orderIds = [];
  const userIds = [];
  for (const order of orders) {
    orderIds.push(order._id);
    if (order.userId) userIds.push(order.userId);
  }
  const [paymentStatusByOrderId, emailByUserId] = await Promise.all([
    findPaymentStatuses(orderIds),
    findCustomerEmails(userIds),
  ]);

  const items = [];
  for (const order of orders) {
    const paymentStatus = getPaymentStatus(paymentStatusByOrderId, order);
    const customerEmail = emailByUserId.get(String(order.userId)) || null;
    items.push(formatOrderSummary(order, paymentStatus, customerEmail));
  }
  response.json({ items: items, page: paging.page, limit: paging.limit, total: total });
});

// Order detail.
router.get("/admin/orders/:orderId", requireAdmin, async (request, response) => {
  const found = await findOrderOrFail(request.params.orderId);
  response.json(formatOrderDetail(found.order, found.paymentStatus, found.customerEmail));
});

router.post('/admin/orders/:orderId/refund', requireAdmin, async (req, res) => {
  const { order, paymentStatus } = await findOrderOrFail(req.params.orderId);
  if (paymentStatus !== 'REFUNDED') {
    if (paymentStatus !== 'REFUND_PENDING') throw new ApiError(409, 'INVALID_STATUS', 'No refund is due.');
    const now = new Date();
    await Order.updateOne({ _id: order._id, status: order.status, refundedAt: null }, {
      $set: { refundedAt: now, updatedAt: now },
      $push: { statusHistory: { status: order.status, actorRole: 'SELLER_ADMIN', at: now, note: 'Refund recorded by the store.' } },
    });
  }
  const found = await findOrderOrFail(req.params.orderId);
  res.json(formatOrderDetail(found.order, found.paymentStatus, found.customerEmail));
});

router.get('/admin/backup-status', requireAdmin, async (_req, res) => {
  const fs = require('node:fs/promises');
  const path = require('node:path');
  const directory = process.env.BACKUP_DIR || path.resolve(__dirname, '../../backups');
  const database = Order.db.name;
  let latest = null;
  try {
    const files = await fs.readdir(directory);
    for (const name of files.filter(n => /^ecomut_mongo_backup_[\w-]+\.gz$/.test(n)).sort().reverse()) {
      try {
        const archive = path.join(directory, name);
        const [stat, raw] = await Promise.all([fs.stat(archive), fs.readFile(archive + '.json', 'utf8')]);
        const metadata = JSON.parse(raw);
        if (stat.isFile() && stat.size > 0 && stat.size === metadata.bytes && database === metadata.database &&
            Number.isFinite(Date.parse(metadata.createdAt))) {
          latest = { createdAt: metadata.createdAt, bytes: stat.size };
          break;
        }
      } catch { /* A partial or expired archive is not a completed backup. */ }
    }
  } catch (err) { if (err.code !== 'ENOENT') throw err; }
  res.json({ latest });
});
router.get('/admin/overview', requireAdmin, async (req, res) => {
  const days = req.query.days === '30' ? 30 : 7;
  const zone = 'Asia/Ho_Chi_Minh';
  const today = new Date().toLocaleDateString('en-CA', { timeZone: zone });
  const start = new Date(new Date(today + 'T00:00:00+07:00').getTime() - (days - 1) * 86400000);
  const [sales, pending, returns, lowStock] = await Promise.all([
    Order.aggregate([
      { $match: { status: { $in: ['DELIVERED', 'COMPLETED'] } } },
      { $set: { delivered: { $ifNull: ['$shipment.deliveredAt', '$updatedAt'] } } },
      { $match: { delivered: { $gte: start } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$delivered', timezone: zone } }, amount: { $sum: { $toDouble: '$totalAmount' } } } },
    ]),
    Order.countDocuments({ status: 'PENDING' }),
    Order.countDocuments({ status: 'RETURN_REQUESTED' }),
    require('../catalog/models/Variant').Variant.countDocuments({ isArchived: false, stock: { $lt: 5 } }),
  ]);
  const values = new Map(sales.map(row => [row._id, row.amount]));
  const trend = Array.from({ length: days }, (_, i) => {
    const day = new Date(start.getTime() + i * 86400000).toLocaleDateString('en-CA', { timeZone: zone });
    return { day, amount: values.get(day) || 0 };
  });
  res.json({ pending, returns, lowStock, trend, total: trend.reduce((sum, row) => sum + row.amount, 0) });
});

/* ---------- Changing order status ---------- */

router.patch("/admin/orders/:orderId/status", requireAdmin, async (request, response) => {
  const orderId = request.params.orderId;
  checkId(orderId, "orderId");
  const body = request.body || {};
  const newStatus = body.status;
  const details = [];
  if (!orderService.previousStatus.has(newStatus)) {
    details.push({ field: "status", issue: "Choose a supported fulfillment step." });
  }

  let carrier = null;
  if (body.carrier !== undefined && body.carrier !== null) {
    if (typeof body.carrier !== "string" || body.carrier.trim().length > 100) {
      details.push({ field: "carrier", issue: "must be a string up to 100 characters" });
    } else {
      carrier = body.carrier.trim() || null;
    }
  }

  let trackingCode = null;
  if (body.trackingCode !== undefined && body.trackingCode !== null) {
    if (typeof body.trackingCode !== "string" || body.trackingCode.trim().length > 100) {
      details.push({ field: "trackingCode", issue: "must be a string up to 100 characters" });
    } else {
      trackingCode = body.trackingCode.trim() || null;
    }
  }

  let note = null;
  if (body.note !== undefined && body.note !== null) {
    if (typeof body.note !== "string" || body.note.trim().length > 255) {
      details.push({ field: "note", issue: "must be a string up to 255 characters" });
    } else {
      note = body.note.trim() || null;
    }
  }

  if (details.length > 0) {
    throw createValidationError(details);
  }

  try {
    const deliveryPhoto = newStatus === 'DELIVERED' && body.photo ? await require('../reviews/routes').readPhoto(body.photo) : undefined;
    const { shipperName, shipperPhone, estimatedDate } = body;
    for (const field of ['shipperName', 'shipperPhone']) {
      if (body[field] != null && (typeof body[field] !== 'string' || body[field].length > 100)) throw createValidationError([{ field, issue: 'Use up to 100 characters.' }]);
    }
    if (estimatedDate && (typeof estimatedDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(estimatedDate) || !Number.isFinite(Date.parse(estimatedDate)))) {
      throw createValidationError([{ field: 'estimatedDate', issue: 'Use YYYY-MM-DD.' }]);
    }
    await orderService.adminUpdateStatus(orderId, newStatus, { carrier, trackingCode, note, shipperName, shipperPhone, estimatedDate, deliveryPhoto });
  } catch (error) {
    const status = { NOT_FOUND: 404, INVALID_STATUS_TRANSITION: 409, PAYMENT_NOT_CONFIRMED: 409 }[error.code];
    if (status) throw new ApiError(status, error.code, error.message);
    throw error;
  }
  const found = await findOrderOrFail(orderId);
  response.json(formatOrderDetail(found.order, found.paymentStatus, found.customerEmail));
});

router.post("/admin/orders/:orderId/cancel", requireAdmin, async (request, response) => {
  const orderId = request.params.orderId;
  checkId(orderId, "orderId");
  try {
    await orderService.cancelOrder(orderId, { role: "SELLER_ADMIN", reason: request.body?.reason });
  } catch (error) {
    const status = { NOT_FOUND: 404, ORDER_NOT_CANCELLABLE: 409, VALIDATION_FAILED: 400 }[error.code];
    if (status) throw new ApiError(status, error.code, error.message);
    throw error;
  }
  const found = await findOrderOrFail(orderId);
  response.json(formatOrderDetail(found.order, found.paymentStatus, found.customerEmail));
});

module.exports = router;
