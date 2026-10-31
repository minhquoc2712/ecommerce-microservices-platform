'use strict';

const { User } = require('../models/User');

/**
 * Find a user document by email address.
 *
 * @param {string} email
 * @returns {Promise<Object | null>}
 */
async function findByEmail(email) {
  if (!email || typeof email !== 'string') return null;
  return User.findOne({ email: email.toLowerCase().trim() }).lean();
}

/**
 * Persist a new user document.
 *
 * @param {{ email: string, passwordHash: string, role?: string }} data
 * @returns {Promise<Object>}
 */
async function create(data) {
  const user = new User(data);
  return user.save();
}

/**
 * Find a user document by its MongoDB ObjectId.
 *
 * @param {string | import('mongoose').Types.ObjectId} id
 * @returns {Promise<Object | null>}
 */
async function findById(id) {
  return User.findById(id).lean();
}

module.exports = { findByEmail, create, findById };
