const express = require('express');
const compression = require('compression');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');

// Auto-load .env in local development if present
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = val.replace(/^["']|["']$/g, '');
      }
    }
  });
}
const archiver = require('archiver');
const multer = require('multer');
const jwt = require('jsonwebtoken');
const { generateOrderA4Pdf } = require('./pdfGenerator');
const cloudinary = require('./cloudinaryConfig');

const {
  initDatabase,
  calculateDeliveryInfo,
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  deleteOrder,
  verifyAdminPasscode,
  getOrdersPaused,
  setOrdersPaused,
  getPaymentConfig,
  setPaymentConfig,
  cleanupOldImages,
  db
} = require('./database');

const {
  globalLimiter,
  orderSubmissionLimiter,
  adminAuthLimiter,
  requireAdminAuth,
  sanitizeString,
  JWT_SECRET
} = require('./middleware/security');

// Use memory storage — we manually route to Cloudinary or Google Drive
const memUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 35 * 1024 * 1024, files: 100 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (allowed.includes(file.mimetype.toLowerCase())) cb(null, true);
    else cb(new Error('Only JPG, PNG, WebP images allowed.'), false);
  }
});

const app = express();

// ── Core Middleware ───────────────────────────────────────────────────────────
app.use(compression());
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(globalLimiter);

// Serve Vite build in local/non-Vercel environments
const clientDistPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath, {
    maxAge: '1y',
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      else if (filePath.includes('/assets/')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
  }));
}

// ── Health ────────────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  const mem = process.memoryUsage();
  res.json({
    status: 'online',
    brand: 'PolaroidSnapzz',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    db: 'Turso (Cloud SQLite)',
    photoStorage: 'Google Drive',
    screenshotStorage: 'Cloudinary',
    memory: { rssMB: (mem.rss / 1048576).toFixed(2), heapUsedMB: (mem.heapUsed / 1048576).toFixed(2) }
  });
});

// ── Cutoff Info ───────────────────────────────────────────────────────────────
app.get('/api/cutoff-info', async (req, res) => {
  try {
    const info = await calculateDeliveryInfo();
    res.json({ serverTime: new Date().toISOString(), ...info });
  } catch (err) {
    res.status(500).json({ error: 'Failed to calculate cutoff info.' });
  }
});

// ── Payment Config (Public) ───────────────────────────────────────────────────
app.get('/api/payment-config', async (req, res) => {
  try {
    const config = await getPaymentConfig();
    res.json({ success: true, paymentConfig: config });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch payment configuration.' });
  }
});

// ── Payment Config (Admin update) ────────────────────────────────────────────
app.post('/api/admin/payment-config',
  requireAdminAuth,
  memUpload.single('qrCode'),
  async (req, res) => {
    try {
      const upiId = sanitizeString(req.body.upiId);
      const payeeName = sanitizeString(req.body.payeeName);

      let qrCodeUrl;
      if (req.file) {
        // Upload QR code image to Cloudinary
        const result = await new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            { folder: 'polaroid_shop/qr_codes', resource_type: 'image' },
            (err, res) => err ? reject(err) : resolve(res)
          );
          stream.end(req.file.buffer);
        });
        qrCodeUrl = result.secure_url;
      }

      const updatedConfig = await setPaymentConfig({
        upiId: upiId || undefined,
        payeeName: payeeName || undefined,
        qrCodeUrl: qrCodeUrl || undefined
      });

      res.json({ success: true, paymentConfig: updatedConfig });
    } catch (err) {
      console.error('Payment config update error:', err);
      res.status(500).json({ error: 'Failed to update payment settings.' });
    }
  }
);

// ── Order Tracking (Public) ───────────────────────────────────────────────────
app.get('/api/orders/track', async (req, res) => {
  try {
    const q = sanitizeString(req.query.q || '').trim();
    if (!q) return res.status(400).json({ error: 'Please provide an Order ID or 10-digit phone number.' });

    let order = null;
    if (q.toUpperCase().startsWith('POL-')) {
      order = await db.prepare(
        'SELECT id, customer_name, package_type, package_quantity, status, expected_delivery_date, cutoff_batch, created_at FROM orders WHERE id = ?'
      ).get(q.toUpperCase());
    } else {
      // Require phone number to have at least 10 digits to prevent privacy leaks with single-digit queries
      const cleanPhone = q.replace(/\D/g, '');
      if (cleanPhone.length < 10) {
        return res.status(400).json({ error: 'Please provide a valid 10-digit mobile number or full Order ID.' });
      }
      order = await db.prepare(
        'SELECT id, customer_name, package_type, package_quantity, status, expected_delivery_date, cutoff_batch, created_at FROM orders WHERE contact_no = ? ORDER BY created_at DESC LIMIT 1'
      ).get(cleanPhone);
    }

    if (!order) return res.status(404).json({ error: `No order found for "${q}". Please check your details.` });
    res.json({ order });
  } catch (err) {
    res.status(500).json({ error: 'Failed to look up order.' });
  }
});

// ── Instant / Offline A4 PDF Generator (Zero-setup instant download) ──────────
app.post('/api/generate-pdf',
  memUpload.array('photos', 100),
  async (req, res) => {
    try {
      const files = req.files;
      if (!files || files.length === 0) {
        return res.status(400).json({ error: 'Please upload at least one photo.' });
      }

      const packageType = sanitizeString(req.body.packageType) || 'Small Pack';
      let captions = [];
      try {
        captions = JSON.parse(req.body.captions || '[]');
      } catch {
        captions = [];
      }

      const photos = files.map((file, idx) => ({
        buffer: file.buffer,
        originalName: file.originalname,
        caption: captions[idx] || ''
      }));

      const customerName = sanitizeString(req.body.customerName || '').replace(/[^a-zA-Z0-9_\s-]/g, '').trim().replace(/\s+/g, '_');
      const phoneNumber = sanitizeString(req.body.phoneNumber || '').replace(/[^0-9]/g, '');
      const nameParts = [customerName, phoneNumber].filter(Boolean);
      const fileIdentifier = nameParts.length > 0 ? nameParts.join('_') : 'ORDER_' + Math.floor(1000 + Math.random() * 9000);
      const isMicro = packageType.toLowerCase().includes('micro') || packageType.toLowerCase().includes('phone') || packageType.toLowerCase().includes('case') || packageType.toLowerCase().includes('30');
      const isMedium = !isMicro && (packageType.toLowerCase().includes('medium') || packageType.toLowerCase().includes('9'));
      const typeTag = isMicro ? 'PhoneCase_Mini' : isMedium ? 'Medium' : 'Mini';
      const filename = `${typeTag}_Polaroids_${fileIdentifier}_${photos.length}photos.pdf`;

      const tempOrder = {
        id: fileIdentifier,
        package_type: packageType,
        package_quantity: photos.length,
        customer_name: customerName || 'Offline Order',
        contact_no: phoneNumber || ''
      };

      const pdfBuffer = await generateOrderA4Pdf(tempOrder, photos, null);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(pdfBuffer);
    } catch (err) {
      console.error('Instant PDF generation error:', err);
      res.status(500).json({ error: 'Failed to generate PDF: ' + err.message });
    }
  }
);

// ── Submit Order ──────────────────────────────────────────────────────────────
app.post('/api/orders',
  orderSubmissionLimiter,
  memUpload.fields([{ name: 'photos', maxCount: 60 }, { name: 'paymentScreenshot', maxCount: 1 }]),
  async (req, res) => {
    try {
      if (await getOrdersPaused()) {
        return res.status(403).json({ error: 'Orders are currently paused. Please check back shortly.' });
      }

      const files = req.files;
      if (!files?.photos?.length) return res.status(400).json({ error: 'Please upload at least one photo.' });
      if (!files?.paymentScreenshot?.length) return res.status(400).json({ error: 'Please upload your payment screenshot.' });

      const b = req.body;
      const customerName = sanitizeString(b.customerName);
      const collegeId    = sanitizeString(b.collegeId);
      const regNo        = sanitizeString(b.regNo);
      const contactNo    = sanitizeString(b.contactNo);
      const utrNumber    = sanitizeString(b.utrNumber);

      if (!customerName || !collegeId || !regNo || !contactNo || !utrNumber) {
        return res.status(400).json({ error: 'All fields (Name, College, Reg No, Contact, UTR) are required.' });
      }

      // Validate UTR format and check for duplicate submissions
      const cleanUtr = utrNumber.replace(/\D/g, '');
      if (cleanUtr.length !== 12) {
        return res.status(400).json({ error: 'Please enter a valid 12-digit UTR transaction number.' });
      }
      const existingUtr = await db.prepare('SELECT id FROM orders WHERE utr_number = ?').get(cleanUtr);
      if (existingUtr) {
        return res.status(400).json({ error: `UTR ${cleanUtr} has already been recorded for order ${existingUtr.id}. If this is an error, please contact support.` });
      }

      // 1. Upload payment screenshot → Cloudinary (with automatic fallback to base64 Data URI)
      const screenshotFile = files.paymentScreenshot ? files.paymentScreenshot[0] : null;
      let screenshotCloudinaryUrl = '';

      if (screenshotFile) {
        if (process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_CLOUD_NAME) {
          try {
            const cloudinaryResult = await new Promise((resolve, reject) => {
              const stream = cloudinary.uploader.upload_stream(
                { folder: 'polaroid_shop/payment_screenshots', resource_type: 'image' },
                (err, result) => err ? reject(err) : resolve(result)
              );
              stream.end(screenshotFile.buffer);
            });
            screenshotCloudinaryUrl = cloudinaryResult.secure_url;
          } catch (cloudErr) {
            console.warn('Cloudinary upload warning:', cloudErr.message);
            screenshotCloudinaryUrl = `data:${screenshotFile.mimetype || 'image/jpeg'};base64,${screenshotFile.buffer.toString('base64')}`;
          }
        } else {
          // Cloudinary credentials not configured: store directly as data URI
          screenshotCloudinaryUrl = `data:${screenshotFile.mimetype || 'image/jpeg'};base64,${screenshotFile.buffer.toString('base64')}`;
        }
      }

      // 2. Generate Single Authoritative Order ID
      const orderId = 'POL-' + Math.floor(100000 + Math.random() * 900000);

      // 3. Upload photos + PDF → Google Drive
      let driveFolderLink = null;
      let photoLinks = [];
      let pdfDriveLink = null;

      try {
        const { orchestrateOrderUploads } = require('./uploadOrchestrator');
        const captions = JSON.parse(b.captions || '[]');

        const photosForDrive = files.photos.map((f, i) => ({
          buffer: f.buffer,
          originalName: f.originalname,
          mimeType: f.mimetype,
          caption: captions[i] || ''
        }));

        // Generate A4 PDF for Drive
        const deliveryInfo = await calculateDeliveryInfo();
        const tempOrderData = {
          id: orderId,
          customer_name: customerName,
          college_id: collegeId,
          reg_no: regNo,
          contact_no: contactNo,
          package_type: sanitizeString(b.packageType) || 'Classic Pack',
          package_quantity: parseInt(b.packageQuantity) || files.photos.length,
          total_amount: parseFloat(b.totalAmount) || 0,
          utr_number: cleanUtr,
          expected_delivery_date: deliveryInfo.expectedDeliveryDate,
          status: 'Pending Verification',
          payment_screenshot: screenshotCloudinaryUrl
        };

        const pdfBuffer = await generateOrderA4Pdf(tempOrderData, photosForDrive, null);

        const driveResult = await orchestrateOrderUploads(
          orderId, customerName, photosForDrive,
          screenshotFile.buffer, screenshotFile.originalname,
          pdfBuffer
        );

        driveFolderLink = driveResult.driveFolderLink;
        photoLinks = driveResult.photoLinks || [];
        pdfDriveLink = driveResult.pdfLink;
      } catch (driveErr) {
        console.warn('Google Drive upload warning:', driveErr.message);
        // Continue even if Drive fails — order is still saved to DB
      }

      // 4. Save order to Turso DB
      const captions = JSON.parse(b.captions || '[]');
      const photoRecords = files.photos.map((file, idx) => ({
        filename: photoLinks[idx] || file.originalname,
        originalName: file.originalname,
        caption: captions[idx] || '',
        sizeBytes: file.size || 0
      }));

      const newOrderData = {
        id: orderId, // Consistent ID across Drive & DB
        customerName,
        collegeId,
        regNo,
        contactNo,
        deliveryLocation: sanitizeString(b.deliveryLocation) || 'College Campus',
        packageType:      sanitizeString(b.packageType) || 'Classic Pack',
        packageQuantity:  parseInt(b.packageQuantity) || files.photos.length,
        frameStyle:       sanitizeString(b.frameStyle) || 'Classic White',
        totalAmount:      Math.max(1, parseFloat(b.totalAmount) || 0),
        utrNumber:        cleanUtr,
        paymentScreenshot: screenshotCloudinaryUrl,   // Cloudinary URL for dashboard
        driveFolderLink:   driveFolderLink || '',       // Google Drive folder link
        pdfDriveLink:      pdfDriveLink || ''           // PDF link in Drive
      };

      const result = await createOrder(newOrderData, photoRecords);
      res.status(201).json({ success: true, message: 'Order created successfully!', order: result });

    } catch (err) {
      console.error('Order submission error:', err);
      res.status(500).json({ error: 'Failed to process order. ' + err.message });
    }
  }
);

// ── Admin Login ───────────────────────────────────────────────────────────────
app.post('/api/admin/login', adminAuthLimiter, async (req, res) => {
  const { password } = req.body;
  if (!password || !(await verifyAdminPasscode(password))) {
    return res.status(401).json({ error: 'Invalid admin passcode.' });
  }
  const token = jwt.sign({ role: 'admin', loggedInAt: Date.now() }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ success: true, token, message: 'Admin authenticated successfully.' });
});

// ── Admin: Get Orders ─────────────────────────────────────────────────────────
app.get('/api/admin/orders', requireAdminAuth, async (req, res) => {
  try {
    const { cutoffBatch, status } = req.query;
    const orders = await getOrders({ cutoffBatch, status });
    res.json({ orders });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch orders.' });
  }
});

// ── Admin: Update Order Status ────────────────────────────────────────────────
app.patch('/api/admin/orders/:id/status', requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    const existing = await getOrderById(id);
    if (!existing) return res.status(404).json({ error: 'Order not found.' });
    await updateOrderStatus(id, status || existing.status, notes || '');
    res.json({ success: true, message: `Order ${id} updated to ${status}` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update order status.' });
  }
});

// ── Admin: Toggle Store Pause ─────────────────────────────────────────────────
app.post('/api/admin/toggle-orders-paused', requireAdminAuth, async (req, res) => {
  try {
    const isPaused = await setOrdersPaused(Boolean(req.body.paused));
    res.json({ success: true, ordersPaused: isPaused });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update store pause status.' });
  }
});

// ── Admin: Delete Order ───────────────────────────────────────────────────────
app.delete('/api/admin/orders/:id', requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await getOrderById(id);
    if (!existing) return res.status(404).json({ error: 'Order not found.' });
    const deleted = await deleteOrder(id);
    res.json({ success: deleted, message: deleted ? `Order ${id} deleted.` : 'Delete failed.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete order.' });
  }
});

// ── Admin: Export CSV ─────────────────────────────────────────────────────────
app.get('/api/admin/orders/export-csv', requireAdminAuth, async (req, res) => {
  try {
    const { cutoffBatch, status, specificDate, fromDate, toDate } = req.query;
    const orders = await getOrders({ cutoffBatch, status, specificDate, fromDate, toDate });
    const headers = ['Order ID', 'Date', 'Customer Name', 'College', 'Reg No', 'Contact', 'Package', 'Qty', 'Amount', 'Status', 'UTR', 'Delivery Date', 'Drive Folder'];
    const esc = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
    const rows = orders.map(o => [o.id, o.created_at, o.customer_name, o.college_id, o.reg_no, o.contact_no, o.package_type, o.package_quantity, o.total_amount, o.status, o.utr_number, o.expected_delivery_date, o.drive_folder_link || ''].map(esc).join(','));
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=Orders_${new Date().toISOString().split('T')[0]}.csv`);
    res.send([headers.join(','), ...rows].join('\n'));
  } catch (err) {
    res.status(500).json({ error: 'Failed to export CSV.' });
  }
});

// ── Admin: Download A4 PDF (regenerate on demand) ─────────────────────────────
app.get('/api/admin/orders/:id/download-a4-pdf', requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const order = await getOrderById(id);
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const pdfBuffer = await generateOrderA4Pdf(order, order.photos || [], null);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Polaroid_${order.id}.pdf`);
    res.send(pdfBuffer);
  } catch (err) {
    console.error('PDF error:', err);
    res.status(500).json({ error: 'Failed to generate PDF.' });
  }
});

// ── Admin: Download Photos / ZIP (Redirects to Google Drive Order Folder) ─────
app.get('/api/admin/orders/:id/download-zip', requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const order = await getOrderById(id);
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    if (order.drive_folder_link) {
      return res.redirect(order.drive_folder_link);
    }
    res.status(404).json({ error: 'Google Drive folder link not available for this order.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to access order files.' });
  }
});

// ── Error Handling Middleware (Always JSON) ──────────────────────────────────
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'One or more of your photos exceed the 35MB upload limit. Please use a slightly smaller photo.' });
    }
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }
  if (err) {
    console.error('Unhandled request error:', err);
    return res.status(err.status || 500).json({ error: err.message || 'An error occurred while processing your request.' });
  }
  next();
});

// ── SPA Fallback (Express 4 wildcard syntax) ──────────────────────────────────
if (fs.existsSync(clientDistPath)) {
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

// ── Local Dev Server ──────────────────────────────────────────────────────────
if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  initDatabase().then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 PolaroidSnapzz running on http://localhost:${PORT}`);
      console.log(`📦 Photos → Google Drive`);
      console.log(`💳 Payment Screenshots → Cloudinary`);
      console.log(`🗄️  Orders → Turso DB`);
      cleanupOldImages();
      setInterval(cleanupOldImages, 24 * 60 * 60 * 1000);
    });
  }).catch(err => console.error('DB init failed:', err));
}

module.exports = app;
