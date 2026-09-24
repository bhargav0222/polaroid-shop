const crypto = require('crypto');
const { createClient } = require('@libsql/client');

// ── Turso Cloud SQLite Client ─────────────────────────────────────────────────
// Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in your environment / Vercel dashboard.
// For local dev you can use: TURSO_DATABASE_URL=file:local.db (no auth token needed)
const tursoClient = createClient({
  url: process.env.TURSO_DATABASE_URL || 'file:local.db',
  authToken: process.env.TURSO_AUTH_TOKEN || undefined
});

// ── Thin async DB helper ──────────────────────────────────────────────────────
// Mirrors the synchronous better-sqlite3 API as closely as possible so every
// caller only needs to await the result instead of refactoring its logic.
const db = {
  /** Run a statement that returns no rows (CREATE, INSERT, UPDATE, DELETE) */
  exec: async (sql) => {
    await tursoClient.executeMultiple(sql);
  },

  /** Prepared-statement–style helper. Returns { all, get, run } async methods. */
  prepare: (sql) => ({
    all: async (...params) => {
      const rs = await tursoClient.execute({ sql, args: params.flat() });
      return rs.rows.map(row => Object.fromEntries(
        rs.columns.map((col, i) => [col, row[i]])
      ));
    },
    get: async (...params) => {
      const rs = await tursoClient.execute({ sql, args: params.flat() });
      if (!rs.rows.length) return null;
      return Object.fromEntries(rs.columns.map((col, i) => [col, rs.rows[0][i]]));
    },
    run: async (...params) => {
      const rs = await tursoClient.execute({ sql, args: params.flat() });
      return { changes: Number(rs.rowsAffected) };
    }
  })
};

// ── Schema Initialisation ─────────────────────────────────────────────────────
async function initDatabase() {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      college_id TEXT NOT NULL,
      reg_no TEXT NOT NULL,
      contact_no TEXT NOT NULL,
      delivery_location TEXT NOT NULL,
      package_type TEXT NOT NULL,
      package_quantity INTEGER NOT NULL,
      frame_style TEXT NOT NULL,
      total_amount REAL NOT NULL,
      utr_number TEXT NOT NULL,
      payment_screenshot TEXT NOT NULL,
      status TEXT DEFAULT 'Pending Verification',
      cutoff_batch TEXT NOT NULL,
      expected_delivery_date TEXT NOT NULL,
      drive_folder_link TEXT DEFAULT '',
      pdf_drive_link TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS order_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      caption TEXT DEFAULT '',
      size_bytes INTEGER NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS admin_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
    CREATE INDEX IF NOT EXISTS idx_orders_cutoff ON orders(cutoff_batch);
  `);

  // Seed default admin password hash if not already set
  const existingHash = await db.prepare('SELECT value FROM admin_settings WHERE key = ?').get('admin_pass_hash');
  if (!existingHash) {
    const fallbackPass = process.env.ADMIN_PASSWORD || crypto.randomBytes(12).toString('hex');
    const hash = process.env.ADMIN_HASH || crypto.createHash('sha256').update(fallbackPass).digest('hex');
    if (!process.env.ADMIN_HASH && !process.env.ADMIN_PASSWORD) {
      console.log(`🔑 Generated initial admin passcode (set ADMIN_PASSWORD or ADMIN_HASH in .env): ${fallbackPass}`);
    }
    await db.prepare('INSERT INTO admin_settings (key, value) VALUES (?, ?)').run('admin_pass_hash', hash);
  }

  console.log('⚡ Turso cloud database initialized successfully.');
}

// ── Admin Auth ────────────────────────────────────────────────────────────────
async function verifyAdminPasscode(submittedPasscode) {
  if (!submittedPasscode || typeof submittedPasscode !== 'string') return false;
  const row = await db.prepare('SELECT value FROM admin_settings WHERE key = ?').get('admin_pass_hash');
  if (!row || !row.value) return false;
  const submittedHash = crypto.createHash('sha256').update(submittedPasscode).digest('hex');
  const bufA = Buffer.from(row.value, 'utf8');
  const bufB = Buffer.from(submittedHash, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function setAdminPasscode(newPasscode) {
  const hash = crypto.createHash('sha256').update(newPasscode).digest('hex');
  await db.prepare('INSERT OR REPLACE INTO admin_settings (key, value) VALUES (?, ?)').run('admin_pass_hash', hash);
  return hash;
}

// ── Store Pause ───────────────────────────────────────────────────────────────
async function getOrdersPaused() {
  const row = await db.prepare('SELECT value FROM admin_settings WHERE key = ?').get('orders_paused');
  return row ? row.value === 'true' : false;
}

async function setOrdersPaused(paused) {
  const valStr = paused ? 'true' : 'false';
  await db.prepare('INSERT OR REPLACE INTO admin_settings (key, value) VALUES (?, ?)').run('orders_paused', valStr);
  return paused;
}

// ── Payment Config ────────────────────────────────────────────────────────────
async function getPaymentConfig() {
  const [upiIdRow, payeeNameRow, qrCodeRow] = await Promise.all([
    db.prepare('SELECT value FROM admin_settings WHERE key = ?').get('upi_id'),
    db.prepare('SELECT value FROM admin_settings WHERE key = ?').get('payee_name'),
    db.prepare('SELECT value FROM admin_settings WHERE key = ?').get('qr_code_url')
  ]);
  return {
    upiId: upiIdRow ? upiIdRow.value : (process.env.DEFAULT_UPI_ID || 'your-upi@upi'),
    payeeName: payeeNameRow ? payeeNameRow.value : 'PolaroidSnapzz',
    qrCodeUrl: qrCodeRow ? qrCodeRow.value : '/logo.jpg'
  };
}

async function setPaymentConfig({ upiId, payeeName, qrCodeUrl }) {
  const updates = [];
  if (upiId !== undefined)    updates.push(db.prepare('INSERT OR REPLACE INTO admin_settings (key, value) VALUES (?, ?)').run('upi_id', String(upiId)));
  if (payeeName !== undefined) updates.push(db.prepare('INSERT OR REPLACE INTO admin_settings (key, value) VALUES (?, ?)').run('payee_name', String(payeeName)));
  if (qrCodeUrl !== undefined) updates.push(db.prepare('INSERT OR REPLACE INTO admin_settings (key, value) VALUES (?, ?)').run('qr_code_url', String(qrCodeUrl)));
  await Promise.all(updates);
  return getPaymentConfig();
}

// ── Cutoff Calculator (India Standard Time - IST Asia/Kolkata) ────────────────
async function calculateDeliveryInfo() {
  const now = new Date();
  
  // Format current time components in Asia/Kolkata
  const istFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric',
    hour12: false
  });
  const parts = istFormatter.formatToParts(now).reduce((acc, part) => {
    acc[part.type] = part.value;
    return acc;
  }, {});

  const currentHour = parseInt(parts.hour, 10);
  const currentMin  = parseInt(parts.minute, 10);
  const isBefore5PM = currentHour < 17 || (currentHour === 17 && currentMin === 0);

  const year = parseInt(parts.year, 10);
  const month = parseInt(parts.month, 10) - 1;
  const day = parseInt(parts.day, 10);

  const cutoffBatchDate = new Date(Date.UTC(year, month, day));
  if (!isBefore5PM) cutoffBatchDate.setUTCDate(cutoffBatchDate.getUTCDate() + 1);
  const cutoffBatchStr = cutoffBatchDate.toISOString().split('T')[0];

  const deliveryDate = new Date(Date.UTC(year, month, day));
  deliveryDate.setUTCDate(deliveryDate.getUTCDate() + (isBefore5PM ? 1 : 2));
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Kolkata' };
  const formattedDeliveryDate = deliveryDate.toLocaleDateString('en-US', options);
  const isoDeliveryDate = deliveryDate.toISOString().split('T')[0];

  // Next 5:00 PM IST is 11:30 AM UTC on the same day if before 5PM, or next day if after 5PM
  const nextCutoff = new Date(Date.UTC(year, month, day, 11, 30, 0, 0));
  if (!isBefore5PM) {
    nextCutoff.setUTCDate(nextCutoff.getUTCDate() + 1);
  }

  const ordersPaused = await getOrdersPaused();

  return {
    serverTime: now.toISOString(),
    isBeforeCutoff: isBefore5PM,
    cutoffBatch: cutoffBatchStr,
    expectedDeliveryDate: isoDeliveryDate,
    formattedDeliveryDate,
    nextCutoffTimestamp: nextCutoff.getTime(),
    ordersPaused
  };
}

// ── Create Order ──────────────────────────────────────────────────────────────
async function createOrder(orderData, photos) {
  if (await getOrdersPaused()) {
    throw new Error('Orders are currently paused by the store admin. Please check back shortly!');
  }
  const deliveryInfo = await calculateDeliveryInfo();
  // Reuse existing ID if provided, otherwise generate one
  const orderId = orderData.id || ('POL-' + Math.floor(100000 + Math.random() * 900000));

  await db.prepare(`
    INSERT INTO orders (
      id, customer_name, college_id, reg_no, contact_no, delivery_location,
      package_type, package_quantity, frame_style, total_amount,
      utr_number, payment_screenshot, cutoff_batch, expected_delivery_date,
      drive_folder_link, pdf_drive_link
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    orderId,
    orderData.customerName,
    orderData.collegeId,
    orderData.regNo,
    orderData.contactNo,
    orderData.deliveryLocation || 'College Campus',
    orderData.packageType,
    orderData.packageQuantity,
    orderData.frameStyle || 'Classic White',
    orderData.totalAmount,
    orderData.utrNumber,
    orderData.paymentScreenshot,
    deliveryInfo.cutoffBatch,
    deliveryInfo.expectedDeliveryDate,
    orderData.driveFolderLink || '',
    orderData.pdfDriveLink || ''
  );

  for (const photo of photos) {
    await db.prepare(`
      INSERT INTO order_photos (order_id, filename, original_name, caption, size_bytes)
      VALUES (?, ?, ?, ?, ?)
    `).run(orderId, photo.filename, photo.originalName, photo.caption || '', photo.sizeBytes || 0);
  }

  return getOrderById(orderId);
}

// ── Fetch Orders ──────────────────────────────────────────────────────────────
async function getOrders(filter = {}) {
  let query = 'SELECT * FROM orders';
  const params = [];
  const conditions = [];

  if (filter.cutoffBatch)  { conditions.push('cutoff_batch = ?');          params.push(filter.cutoffBatch); }
  if (filter.status)       { conditions.push('status = ?');                params.push(filter.status); }
  if (filter.specificDate) { conditions.push('DATE(created_at) = ?');      params.push(filter.specificDate); }
  if (filter.fromDate)     { conditions.push('DATE(created_at) >= ?');     params.push(filter.fromDate); }
  if (filter.toDate)       { conditions.push('DATE(created_at) <= ?');     params.push(filter.toDate); }

  if (conditions.length > 0) query += ' WHERE ' + conditions.join(' AND ');
  query += ' ORDER BY created_at DESC';

  const orders = await db.prepare(query).all(...params);
  const withPhotos = await Promise.all(
    orders.map(async order => ({
      ...order,
      photos: await db.prepare('SELECT * FROM order_photos WHERE order_id = ?').all(order.id)
    }))
  );
  return withPhotos;
}

// ── Get Single Order ──────────────────────────────────────────────────────────
async function getOrderById(orderId) {
  const order = await db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) return null;
  const photos = await db.prepare('SELECT * FROM order_photos WHERE order_id = ?').all(orderId);
  return { ...order, photos };
}

// ── Update Status ─────────────────────────────────────────────────────────────
async function updateOrderStatus(orderId, status, notes = '') {
  return db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, orderId);
}

// ── Delete Order ──────────────────────────────────────────────────────────────
// With Cloudinary, files are stored in the cloud — deletion is handled via Cloudinary API.
// The publicId is stored as the filename in order_photos (e.g. "polaroid_shop/uuid").
async function deleteOrder(orderId) {
  const order = await getOrderById(orderId);
  if (!order) return false;

  // Delete Cloudinary assets if cloudinary is configured
  try {
    const cloudinary = require('./cloudinaryConfig');
    const publicIdsToDelete = [];
    if (order.payment_screenshot) publicIdsToDelete.push(order.payment_screenshot);
    if (order.photos) order.photos.forEach(p => { if (p.filename) publicIdsToDelete.push(p.filename); });
    if (publicIdsToDelete.length > 0) {
      await cloudinary.api.delete_resources(publicIdsToDelete, { resource_type: 'image' });
    }
  } catch (e) {
    console.warn('Cloudinary delete skipped (not configured or error):', e.message);
  }

  await db.prepare('DELETE FROM order_photos WHERE order_id = ?').run(orderId);
  await db.prepare('DELETE FROM orders WHERE id = ?').run(orderId);
  return true;
}

// ── Cleanup Old Images (Cloudinary version) ───────────────────────────────────
async function cleanupOldImages() {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const cutoffDateStr = sevenDaysAgo.toISOString().split('T')[0];

    const oldOrders = await db.prepare(
      'SELECT id, payment_screenshot FROM orders WHERE DATE(created_at) < ?'
    ).all(cutoffDateStr);

    let deletedCount = 0;
    for (const order of oldOrders) {
      const photos = await db.prepare('SELECT filename FROM order_photos WHERE order_id = ?').all(order.id);
      const publicIds = photos.map(p => p.filename).filter(Boolean);
      if (order.payment_screenshot) publicIds.push(order.payment_screenshot);

      if (publicIds.length > 0) {
        try {
          const cloudinary = require('./cloudinaryConfig');
          await cloudinary.api.delete_resources(publicIds, { resource_type: 'image' });
          deletedCount += publicIds.length;
        } catch (e) {
          console.warn('Cloudinary cleanup error:', e.message);
        }
      }

      await db.prepare('DELETE FROM order_photos WHERE order_id = ?').run(order.id);
      await db.prepare("UPDATE orders SET payment_screenshot = 'deleted' WHERE id = ?").run(order.id);
    }

    if (deletedCount > 0) {
      console.log(`🧹 Cleaned up ${deletedCount} Cloudinary assets for orders older than 7 days.`);
    }
  } catch (err) {
    console.error('Cleanup error:', err);
  }
}

module.exports = {
  db,
  initDatabase,
  calculateDeliveryInfo,
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  deleteOrder,
  verifyAdminPasscode,
  setAdminPasscode,
  getOrdersPaused,
  setOrdersPaused,
  getPaymentConfig,
  setPaymentConfig,
  cleanupOldImages
};
