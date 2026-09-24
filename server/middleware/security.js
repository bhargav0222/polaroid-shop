const rateLimit = require('express-rate-limit');
const path = require('path');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production'
  ? (() => { console.error('⚠️ CRITICAL: JWT_SECRET is not set in production environment variables.'); return crypto.randomBytes(32).toString('hex'); })()
  : 'polaroid_dev_only_jwt_secret_change_in_production');

// ── Rate Limiters ─────────────────────────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  message: { error: 'Too many requests from this IP, please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false
});

const orderSubmissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Order limit exceeded. Please wait a few minutes before submitting another order.' }
});

const adminAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'Too many login attempts. Admin login locked for 15 minutes.' }
});

// ── JWT Admin Auth ────────────────────────────────────────────────────────────
function requireAdminAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Admin authentication required.' });
  }
  const token = authHeader.split(' ')[1];
  try {
    req.adminUser = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Forbidden: Invalid or expired admin session token.' });
  }
}

// ── Input Sanitizer ───────────────────────────────────────────────────────────
function sanitizeString(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>]/g, '').trim();
}

function safeFilename(filename) {
  if (typeof filename !== 'string') return '';
  return path.basename(filename);
}

// UPLOADS_DIR is null — all storage is cloud-based
const UPLOADS_DIR = null;

module.exports = {
  globalLimiter,
  orderSubmissionLimiter,
  adminAuthLimiter,
  requireAdminAuth,
  sanitizeString,
  safeFilename,
  JWT_SECRET,
  UPLOADS_DIR
};
