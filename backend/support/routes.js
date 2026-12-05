'use strict';
const { Router } = require('express');
const mongoose = require('mongoose');
const { verifyToken } = require('../auth');
const requireAdmin = require('../common/requireAdmin');
const { ApiError, checkId } = require('../common/http');
const Ticket = mongoose.model('SupportTicket', new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  topic: String, message: String, reply: { type: String, default: '' },
}, { timestamps: true }));
const router = Router();
function field(value, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max)
    throw new ApiError(400, 'INVALID_MESSAGE', 'Check the length of your message.');
  return value.trim();
}
router.post('/support/tickets', verifyToken, async (req, res) => {
  const ticket = await Ticket.create({ userId: req.user.id, topic: field(req.body?.topic, 100), message: field(req.body?.message, 1500) });
  res.status(201).json({ id: ticket.id, topic: ticket.topic, message: ticket.message, reply: '' });
});
router.get('/support/tickets', verifyToken, async (req, res) => {
  const rows = await Ticket.find({ userId: req.user.id }, 'topic message reply').sort({ _id: -1 }).limit(20).lean();
  res.json({ items: rows.map(r => ({ id: String(r._id), topic: r.topic, message: r.message, reply: r.reply })) });
});
router.get('/admin/support/tickets', requireAdmin, async (req, res) => {
  const page = Math.max(1, Math.min(10000, parseInt(req.query.page, 10) || 1));
  const [items, total] = await Promise.all([Ticket.find({}, 'topic message reply').sort({ _id: -1 }).skip((page-1)*20).limit(20).lean(), Ticket.countDocuments()]);
  res.json({ items, total });
});
router.patch('/admin/support/tickets/:id', requireAdmin, async (req, res) => {
  checkId(req.params.id, 'ticketId');
  const reply = field(req.body?.reply, 1500);
  const result = await Ticket.updateOne({ _id: req.params.id }, { $set: { reply } });
  if (!result.matchedCount) throw new ApiError(404, 'NOT_FOUND', 'Resource not found.');
  res.json({ reply });
});
module.exports = router;

