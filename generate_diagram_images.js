const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const outputDir = path.join(__dirname, 'docs', 'diagrams');
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

// Visual Palette - Modern Architectural Blueprint
const PALETTE = {
  bg: '#F8FAFC',
  cardBg: '#FFFFFF',
  cardBorder: '#CBD5E1',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  accentBlue: '#2563EB',
  accentBlueLight: '#EFF6FF',
  accentEmerald: '#059669',
  accentEmeraldLight: '#ECFDF5',
  accentAmber: '#D97706',
  accentAmberLight: '#FFFBEB',
  accentPurple: '#7C3AED',
  accentPurpleLight: '#F5F3FF',
  accentRed: '#DC2626',
  lineDark: '#334155',
  gridLine: '#E2E8F0'
};

// -------------------------------------------------------------
// Helper SVG generators
// -------------------------------------------------------------
function svgBox(x, y, w, h, fill, stroke, rx=8, strokeW=1.5) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}"/>`;
}

function svgText(x, y, text, opts={}) {
  const size = opts.size || 14;
  const weight = opts.bold ? 'font-weight="bold"' : '';
  const fill = opts.color || PALETTE.textPrimary;
  const anchor = opts.anchor || 'middle';
  const fam = opts.mono ? 'Courier, monospace' : 'Arial, sans-serif';
  return `<text x="${x}" y="${y}" font-family="${fam}" font-size="${size}" ${weight} fill="${fill}" text-anchor="${anchor}">${escapeXml(text)}</text>`;
}

function svgLine(x1, y1, x2, y2, color=PALETTE.lineDark, width=2, dashed=false) {
  const dash = dashed ? 'stroke-dasharray="6,4"' : '';
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" ${dash}/>`;
}

function svgArrow(x1, y1, x2, y2, color=PALETTE.lineDark, width=2, dashed=false) {
  const dash = dashed ? 'stroke-dasharray="6,4"' : '';
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" marker-end="url(#arrow)" ${dash}/>`;
}

function escapeXml(unsafe) {
  return String(unsafe).replace(/[<>&'"]/g, c => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
    }
  });
}

function wrapSvg(width, height, content, title, subtitle) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="${PALETTE.lineDark}"/>
    </marker>
    <marker id="arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="${PALETTE.accentBlue}"/>
    </marker>
    <filter id="shadow" x="-5%" y="-5%" width="110%" height="115%">
      <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#0F172A" flood-opacity="0.08"/>
    </filter>
  </defs>
  <rect width="100%" height="100%" fill="${PALETTE.bg}"/>
  <rect x="20" y="20" width="${width-40}" height="70" rx="8" fill="#FFFFFF" stroke="${PALETTE.cardBorder}" stroke-width="1"/>
  <text x="40" y="50" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="${PALETTE.textPrimary}">${escapeXml(title)}</text>
  <text x="40" y="74" font-family="Arial, sans-serif" font-size="12" font-weight="bold" fill="${PALETTE.accentBlue}" letter-spacing="1">${escapeXml(subtitle.toUpperCase())}</text>
  <g filter="url(#shadow)">
    ${content}
  </g>
</svg>`;
}

// -------------------------------------------------------------
// 1. COMPONENT DIAGRAM
// -------------------------------------------------------------
function generateComponentDiagram() {
  const W = 1200, H = 760;
  let c = '';

  // Container 1: Client Tier
  c += svgBox(40, 110, 340, 600, '#FFFFFF', PALETTE.accentBlue, 12, 2);
  c += svgBox(40, 110, 340, 40, PALETTE.accentBlue, PALETTE.accentBlue, 0);
  c += svgText(210, 136, 'PRESENTATION TIER (CLIENT SPA)', { color: '#FFFFFF', bold: true, size: 13 });

  // Components inside Client
  const clientComps = [
    { title: 'Stage1Catalog.jsx', desc: 'Package sizing, quantities, frame style picker', y: 170 },
    { title: 'Stage2DetailsUpload.jsx', desc: 'Student Reg No, hostel, client-side WebWorker compression', y: 260 },
    { title: 'Stage3PaymentCutoff.jsx', desc: 'IST cutoff countdown clock, UPI QR render, UTR validation', y: 350 },
    { title: 'OfflinePdfGenerator.jsx', desc: 'Strategy A: Instant client HTML5 Canvas A4 layout', y: 440 },
    { title: 'AdminDashboard.jsx', desc: 'React.lazy code-split portal, status editor, CSV export', y: 530 },
    { title: 'TrackOrderModal.jsx', desc: 'Public order lookup by Order ID / 10-digit WhatsApp phone', y: 620 }
  ];

  clientComps.forEach(comp => {
    c += svgBox(60, comp.y, 300, 70, PALETTE.accentBlueLight, PALETTE.cardBorder, 6);
    c += svgText(180, comp.y + 26, comp.title, { bold: true, size: 12, color: PALETTE.accentBlue });
    c += svgText(210, comp.y + 48, comp.desc, { size: 10, color: PALETTE.textSecondary });
  });

  // Arrows Client -> API Server
  c += svgArrow(380, 385, 440, 385, PALETTE.lineDark, 2);
  c += svgText(410, 375, 'HTTP / JSON', { size: 10, bold: true, color: PALETTE.textSecondary });

  // Container 2: Backend Tier (Express Serverless)
  c += svgBox(440, 110, 360, 600, '#FFFFFF', PALETTE.textPrimary, 12, 2);
  c += svgBox(440, 110, 360, 40, PALETTE.textPrimary, PALETTE.textPrimary, 0);
  c += svgText(620, 136, 'BACKEND TIER (NODE / EXPRESS 4.x)', { color: '#FFFFFF', bold: true, size: 13 });

  const serverComps = [
    { title: 'Security & Auth Pipeline', desc: 'security.js (Helmet, 3-tier Rate Limiter, Timing-safe SHA-256, JWT)', y: 170, color: PALETTE.accentPurpleLight, border: PALETTE.accentPurple },
    { title: 'API Router & Controllers', desc: 'index.js (15 REST routes, in-memory multer streams, error boundary)', y: 270, color: PALETTE.cardBg, border: PALETTE.cardBorder },
    { title: 'Cutoff & Delivery Engine', desc: 'calculateDeliveryInfo() in database.js (5PM Asia/Kolkata timezone batching)', y: 370, color: PALETTE.cardBg, border: PALETTE.cardBorder },
    { title: 'PDFKit Laser Engine', desc: 'pdfGenerator.js (Strategy B: 300 DPI A4 print-ready sheet + cutting ticks)', y: 470, color: PALETTE.cardBg, border: PALETTE.cardBorder },
    { title: 'Upload Orchestrator (Facade)', desc: 'uploadOrchestrator.js (Coordinates Drive folders & parallel uploads)', y: 570, color: PALETTE.accentAmberLight, border: PALETTE.accentAmber }
  ];

  serverComps.forEach(comp => {
    c += svgBox(460, comp.y, 320, 75, comp.color, comp.border, 6);
    c += svgText(620, comp.y + 26, comp.title, { bold: true, size: 12, color: PALETTE.textPrimary });
    c += svgText(620, comp.y + 48, comp.desc, { size: 9.5, color: PALETTE.textSecondary });
  });

  // Arrows Backend -> External Storage
  c += svgArrow(800, 290, 860, 240, PALETTE.lineDark, 2);
  c += svgArrow(800, 400, 860, 400, PALETTE.lineDark, 2);
  c += svgArrow(800, 590, 860, 570, PALETTE.lineDark, 2);

  // Container 3: Split-Persistence Tier
  c += svgBox(860, 110, 300, 600, '#FFFFFF', PALETTE.accentEmerald, 12, 2);
  c += svgBox(860, 110, 300, 40, PALETTE.accentEmerald, PALETTE.accentEmerald, 0);
  c += svgText(1010, 136, 'SPLIT-PERSISTENCE CLOUD TIER', { color: '#FFFFFF', bold: true, size: 13 });

  const cloudComps = [
    { title: 'Turso Cloud SQLite', sub: 'LibSQL Edge Database', desc: 'Stores order schemas, UTR uniqueness constraint, admin pass hashes. ACID transactions.', y: 180, color: PALETTE.accentEmeraldLight },
    { title: 'Cloudinary CDN', sub: 'Edge Image Optimizer', desc: 'Receives payment screenshot buffer via upload_stream(). Low-latency admin verification.', y: 340, color: PALETTE.accentPurpleLight },
    { title: 'Google Drive API v3', sub: 'Service Account Workspace', desc: 'Dated folders (YYYY-MM-DD), POL-XXXXXX batches, raw full-res customer photos & A4 PDF.', y: 500, color: PALETTE.accentAmberLight }
  ];

  cloudComps.forEach(comp => {
    c += svgBox(880, comp.y, 260, 120, comp.color, PALETTE.cardBorder, 8);
    c += svgText(1010, comp.y + 28, comp.title, { bold: true, size: 13, color: PALETTE.textPrimary });
    c += svgText(1010, comp.y + 48, comp.sub, { bold: true, size: 10, color: PALETTE.textSecondary });
    c += svgText(1010, comp.y + 75, comp.desc, { size: 9, color: PALETTE.textSecondary });
  });

  return wrapSvg(W, H, c, 'PolaroidSnapzz — Structural Component Diagram', 'Decomposition of Client SPA, Serverless Express Core, and Split Cloud Persistence');
}

// -------------------------------------------------------------
// 2. CLASS / SCHEMA DIAGRAM
// -------------------------------------------------------------
function generateClassDiagram() {
  const W = 1200, H = 760;
  let c = '';

  // Class 1: Orders (Aggregate Root)
  c += svgBox(40, 120, 340, 580, '#FFFFFF', PALETTE.accentBlue, 8, 2);
  c += svgBox(40, 120, 340, 38, PALETTE.accentBlue, PALETTE.accentBlue, 0);
  c += svgText(210, 144, '«Entity / Table» Orders', { color: '#FFFFFF', bold: true, size: 13 });
  c += svgBox(40, 158, 340, 22, PALETTE.accentBlueLight, PALETTE.cardBorder, 0);
  c += svgText(50, 174, 'Fields (Relational Schema)', { size: 10, bold: true, color: PALETTE.accentBlue, anchor: 'start' });

  const orderFields = [
    '+ id: TEXT [PK, "POL-XXXXXX"]',
    '+ customer_name: TEXT NOT NULL',
    '+ college_id: TEXT NOT NULL',
    '+ reg_no: TEXT NOT NULL',
    '+ contact_no: TEXT NOT NULL',
    '+ delivery_location: TEXT NOT NULL',
    '+ package_type: TEXT NOT NULL',
    '+ package_quantity: INTEGER NOT NULL',
    '+ frame_style: TEXT NOT NULL',
    '+ total_amount: REAL NOT NULL',
    '+ utr_number: TEXT [UNIQUE, 12-digit]',
    '+ payment_screenshot: TEXT [Cloudinary URL]',
    '+ status: TEXT [Indexed, State Machine]',
    '+ cutoff_batch: TEXT [Indexed, YYYY-MM-DD]',
    '+ expected_delivery_date: TEXT',
    '+ drive_folder_link: TEXT [Google Drive URL]',
    '+ pdf_drive_link: TEXT',
    '+ created_at: DATETIME [Indexed, DEFAULT now]'
  ];

  orderFields.forEach((f, idx) => {
    c += svgText(50, 202 + (idx * 21), f, { size: 10, mono: true, anchor: 'start', color: PALETTE.textPrimary });
  });

  // Class 2: OrderPhotos (1 to Many)
  c += svgBox(430, 120, 330, 260, '#FFFFFF', PALETTE.accentEmerald, 8, 2);
  c += svgBox(430, 120, 330, 38, PALETTE.accentEmerald, PALETTE.accentEmerald, 0);
  c += svgText(595, 144, '«Entity / Table» OrderPhotos', { color: '#FFFFFF', bold: true, size: 13 });
  c += svgBox(430, 158, 330, 22, PALETTE.accentEmeraldLight, PALETTE.cardBorder, 0);
  c += svgText(440, 174, 'Fields', { size: 10, bold: true, color: PALETTE.accentEmerald, anchor: 'start' });

  const photoFields = [
    '+ id: INTEGER [PK, AUTOINCREMENT]',
    '+ order_id: TEXT [FK -> orders.id ON DELETE CASCADE]',
    '+ filename: TEXT NOT NULL',
    '+ original_name: TEXT NOT NULL',
    '+ caption: TEXT DEFAULT ""',
    '+ size_bytes: INTEGER NOT NULL'
  ];
  photoFields.forEach((f, idx) => {
    c += svgText(440, 202 + (idx * 22), f, { size: 10.5, mono: true, anchor: 'start', color: PALETTE.textPrimary });
  });

  // Relation Line: Orders 1 ---- * OrderPhotos
  c += svgLine(380, 250, 430, 250, PALETTE.lineDark, 2);
  c += svgText(395, 240, '1', { size: 11, bold: true });
  c += svgText(415, 240, '0..*', { size: 11, bold: true });

  // Class 3: AdminSettings (Key-Value)
  c += svgBox(430, 430, 330, 270, '#FFFFFF', PALETTE.accentPurple, 8, 2);
  c += svgBox(430, 430, 330, 38, PALETTE.accentPurple, PALETTE.accentPurple, 0);
  c += svgText(595, 454, '«Table / Config» AdminSettings', { color: '#FFFFFF', bold: true, size: 13 });
  c += svgBox(430, 468, 330, 22, PALETTE.accentPurpleLight, PALETTE.cardBorder, 0);
  c += svgText(440, 484, 'Configuration Store', { size: 10, bold: true, color: PALETTE.accentPurple, anchor: 'start' });

  const configFields = [
    '+ key: TEXT [PK]',
    '+ value: TEXT NOT NULL',
    '',
    'Keys Supported:',
    '• "admin_pass_hash": SHA-256 digest',
    '• "orders_paused": "true" | "false"',
    '• "upi_id": Store payment UPI ID',
    '• "payee_name": Merchant display name',
    '• "qr_code_url": Cloudinary QR link'
  ];
  configFields.forEach((f, idx) => {
    c += svgText(440, 510 + (idx * 20), f, { size: 10.5, mono: true, anchor: 'start', color: PALETTE.textPrimary });
  });

  // Class 4: Architecture Controller & Adapters (Right Column)
  c += svgBox(800, 120, 360, 580, '#FFFFFF', PALETTE.textPrimary, 8, 2);
  c += svgBox(800, 120, 360, 38, PALETTE.textPrimary, PALETTE.textPrimary, 0);
  c += svgText(980, 144, '«Controller / Facade Interfaces»', { color: '#FFFFFF', bold: true, size: 13 });

  const controllerMethods = [
    'OrderController (server/index.js)',
    '----------------------------------',
    '+ POST /api/orders (multipart stream)',
    '+ GET  /api/orders/track?q={orderId|phone}',
    '+ POST /api/generate-pdf (instant preview)',
    '+ GET  /api/cutoff-info()',
    '',
    'UploadOrchestrator (Facade)',
    '----------------------------------',
    '+ orchestrateOrderUploads(',
    '    orderId, name, photos[], screenshot, pdf',
    '  ): Promise<DriveLinks>',
    '',
    'GoogleDriveAdapter (googleDrive.js)',
    '----------------------------------',
    '+ initDrive(): boolean (Singleton)',
    '+ createOrderFolder(orderId, name, date)',
    '+ uploadPhotoToDrive(buffer, name, folderId)',
    '+ uploadPDFToDrive(buffer, orderId, folderId)',
    '',
    'PDFGenerator (pdfGenerator.js)',
    '----------------------------------',
    '+ generateOrderA4Pdf(order, photos[]): Buffer'
  ];

  controllerMethods.forEach((m, idx) => {
    const isHeader = m.includes('(') && !m.startsWith('+');
    const color = isHeader ? PALETTE.accentBlue : (m.startsWith('+') ? PALETTE.textPrimary : PALETTE.textSecondary);
    const weight = isHeader ? true : false;
    c += svgText(815, 185 + (idx * 19.5), m, { size: 9.5, mono: true, anchor: 'start', color, bold: weight });
  });

  return wrapSvg(W, H, c, 'PolaroidSnapzz — Structural Class & Entity-Relationship Model', 'Relational Database Schema, Aggregate Roots, Foreign Keys, and Core Facade Interfaces');
}

// -------------------------------------------------------------
// 3. SEQUENCE DIAGRAM
// -------------------------------------------------------------
function generateSequenceDiagram() {
  const W = 1200, H = 760;
  let c = '';

  const lifelines = [
    { title: 'Browser Client\n(React 19)', x: 120, bg: PALETTE.accentBlueLight, stroke: PALETTE.accentBlue },
    { title: 'Express API Gateway\n(Vercel Serverless)', x: 380, bg: PALETTE.textPrimary, stroke: PALETTE.textPrimary, color: '#FFFFFF' },
    { title: 'Cloudinary\n(CDN)', x: 640, bg: PALETTE.accentPurpleLight, stroke: PALETTE.accentPurple },
    { title: 'Google Drive\n(Service Account)', x: 880, bg: PALETTE.accentAmberLight, stroke: PALETTE.accentAmber },
    { title: 'Turso Cloud DB\n(LibSQL SQLite)', x: 1100, bg: PALETTE.accentEmeraldLight, stroke: PALETTE.accentEmerald }
  ];

  // Draw lifelines
  lifelines.forEach(l => {
    c += svgBox(l.x - 70, 110, 140, 50, l.bg, l.stroke, 6);
    const lines = l.title.split('\n');
    c += svgText(l.x, 130, lines[0], { bold: true, size: 11, color: l.color || PALETTE.textPrimary });
    c += svgText(l.x, 146, lines[1], { size: 9.5, color: l.color ? '#CBD5E1' : PALETTE.textSecondary });
    c += svgLine(l.x, 160, l.x, 700, PALETTE.cardBorder, 1.5, true);
  });

  const messages = [
    { from: 120, to: 380, text: '1. POST /api/orders (compressed photos, UTR, form data)', y: 190, color: PALETTE.lineDark },
    { self: 380, text: '2. Rate-limit check & sanitizeString() inputs', y: 230 },
    { self: 380, text: '3. Verify 12-digit UTR uniqueness', y: 270 },
    { from: 380, to: 640, text: '4. upload_stream() payment screenshot', y: 310, color: PALETTE.accentPurple },
    { from: 640, to: 380, text: '5. Return Cloudinary secure_url', y: 350, color: PALETTE.accentPurple, dashed: true },
    { self: 380, text: '6. PDFKit: Render 300 DPI A4 print sheet in-memory', y: 390 },
    { from: 380, to: 880, text: '7. createOrderFolder(POL-XXXXXX, dateStr)', y: 430, color: PALETTE.accentAmber },
    { from: 880, to: 380, text: '8. Return Drive folder ID & webViewLink', y: 470, color: PALETTE.accentAmber, dashed: true },
    { from: 380, to: 880, text: '9. Promise.allSettled: Parallel upload photos[] + A4 PDF', y: 510, color: PALETTE.accentAmber },
    { from: 880, to: 380, text: '10. Return cloud photo IDs & PDF drive link', y: 550, color: PALETTE.accentAmber, dashed: true },
    { from: 380, to: 1100, text: '11. BEGIN TRANSACTION: INSERT orders & order_photos', y: 590, color: PALETTE.accentEmerald },
    { from: 1100, to: 380, text: '12. COMMIT: Return new order row', y: 625, color: PALETTE.accentEmerald, dashed: true },
    { from: 380, to: 120, text: '13. 201 Created: { success: true, order }', y: 665, color: PALETTE.accentBlue, dashed: true }
  ];

  messages.forEach(m => {
    if (m.self) {
      c += `<rect x="${m.self - 8}" y="${m.y - 12}" width="16" height="24" rx="3" fill="#E2E8F0"/>`;
      c += svgArrow(m.self + 8, m.y - 6, m.self + 30, m.y - 6, PALETTE.lineDark, 1.5);
      c += svgLine(m.self + 30, m.y - 6, m.self + 30, m.y + 6, PALETTE.lineDark, 1.5);
      c += svgArrow(m.self + 30, m.y + 6, m.self + 8, m.y + 6, PALETTE.lineDark, 1.5);
      c += svgText(m.self + 38, m.y + 4, m.text, { size: 10, anchor: 'start', bold: true, color: PALETTE.textPrimary });
    } else {
      c += svgArrow(m.from, m.y, m.to, m.y, m.color || PALETTE.lineDark, 2, m.dashed);
      const midX = (m.from + m.to) / 2;
      c += svgBox(midX - 160, m.y - 16, 320, 20, '#FFFFFF', PALETTE.cardBorder, 4);
      c += svgText(midX, m.y - 2, m.text, { size: 9.5, bold: true, color: m.color || PALETTE.textPrimary });
    }
  });

  return wrapSvg(W, H, c, 'PolaroidSnapzz — Behavioral Sequence Diagram (Order Creation)', 'Multi-Tier Parallel Orchestration: Client Upload, Gateway Validation, Dual-Cloud Storage, and DB Commit');
}

// -------------------------------------------------------------
// 4. ACTIVITY DIAGRAM (5:00 PM CUTOFF ENGINE)
// -------------------------------------------------------------
function generateActivityDiagram() {
  const W = 1200, H = 760;
  let c = '';

  // Step 1: Start
  c += `<circle cx="600" cy="130" r="16" fill="${PALETTE.textPrimary}"/>`;
  c += svgText(600, 115, 'START: Order Submission', { size: 11, bold: true });
  c += svgArrow(600, 146, 600, 185);

  // Step 2: Timezone Normalization
  c += svgBox(440, 185, 320, 55, '#FFFFFF', PALETTE.accentBlue, 8);
  c += svgText(600, 208, 'Intl.DateTimeFormat(Asia/Kolkata)', { bold: true, size: 11.5, color: PALETTE.accentBlue });
  c += svgText(600, 226, 'Extract IST year, month, day, hour, minute', { size: 10, color: PALETTE.textSecondary });
  c += svgArrow(600, 240, 600, 280);

  // Step 3: Decision Diamond (Cutoff check)
  const dPts = '600,280 690,325 600,370 510,325';
  c += `<polygon points="${dPts}" fill="${PALETTE.accentAmberLight}" stroke="${PALETTE.accentAmber}" stroke-width="2"/>`;
  c += svgText(600, 322, 'Is Time <= 5:00 PM?', { bold: true, size: 11, color: PALETTE.textPrimary });
  c += svgText(600, 336, '(17:00 IST)', { size: 9.5, color: PALETTE.textSecondary });

  // Left Branch: YES (Before 5 PM)
  c += svgArrow(510, 325, 340, 325, PALETTE.accentEmerald, 2);
  c += svgText(420, 315, '[YES: Before Cutoff]', { size: 10.5, bold: true, color: PALETTE.accentEmerald });
  c += svgArrow(340, 325, 340, 380, PALETTE.accentEmerald, 2);

  c += svgBox(190, 380, 300, 80, PALETTE.accentEmeraldLight, PALETTE.accentEmerald, 8);
  c += svgText(340, 405, 'ASSIGN TO TODAY\'S BATCH', { bold: true, size: 12, color: PALETTE.accentEmerald });
  c += svgText(340, 425, '• cutoff_batch = Current Date (YYYY-MM-DD)', { size: 10, color: PALETTE.textPrimary });
  c += svgText(340, 443, '• expected_delivery_date = TOMORROW (+1 Day)', { size: 10, bold: true, color: PALETTE.textPrimary });

  // Right Branch: NO (After 5 PM)
  c += svgArrow(690, 325, 860, 325, PALETTE.accentRed, 2);
  c += svgText(780, 315, '[NO: After Cutoff]', { size: 10.5, bold: true, color: PALETTE.accentRed });
  c += svgArrow(860, 325, 860, 380, PALETTE.accentRed, 2);

  c += svgBox(710, 380, 300, 80, '#FFF1F2', PALETTE.accentRed, 8);
  c += svgText(860, 405, 'ASSIGN TO NEXT DAY\'S BATCH', { bold: true, size: 12, color: PALETTE.accentRed });
  c += svgText(860, 425, '• cutoff_batch = Tomorrow Date (YYYY-MM-DD)', { size: 10, color: PALETTE.textPrimary });
  c += svgText(860, 443, '• expected_delivery_date = DAY AFTER TOMORROW (+2 Days)', { size: 9.5, bold: true, color: PALETTE.textPrimary });

  // Merge back
  c += svgArrow(340, 460, 340, 510);
  c += svgArrow(860, 460, 860, 510);
  c += svgLine(340, 510, 860, 510, PALETTE.lineDark, 2);
  c += svgArrow(600, 510, 600, 550);

  // Common Action: Persist & Broadcast
  c += svgBox(420, 550, 360, 70, '#FFFFFF', PALETTE.textPrimary, 8);
  c += svgText(600, 574, 'Persist Batch Metadata to Turso DB', { bold: true, size: 12 });
  c += svgText(600, 594, 'Calculate nextCutoffTimestamp & synchronize client countdown', { size: 10, color: PALETTE.textSecondary });
  c += svgArrow(600, 620, 600, 665);

  // End State
  c += `<circle cx="600" cy="685" r="18" fill="none" stroke="${PALETTE.textPrimary}" stroke-width="2"/>`;
  c += `<circle cx="600" cy="685" r="12" fill="${PALETTE.textPrimary}"/>`;
  c += svgText(600, 725, 'END: Batch Scheduled for Print Run', { size: 11, bold: true });

  return wrapSvg(W, H, c, 'PolaroidSnapzz — Behavioral Activity Diagram (5:00 PM Cutoff Logic)', 'Strict Timezone-Independent Asia/Kolkata Batching & Next-Day Physical Print Delivery Scheduler');
}

// -------------------------------------------------------------
// 5. DEPLOYMENT DIAGRAM
// -------------------------------------------------------------
function generateDeploymentDiagram() {
  const W = 1200, H = 760;
  let c = '';

  // Node 1: Client Machine
  c += svgBox(40, 130, 280, 560, '#FFFFFF', PALETTE.accentBlue, 12, 2);
  c += svgBox(40, 130, 280, 40, PALETTE.accentBlue, PALETTE.accentBlue, 0);
  c += svgText(180, 156, '«Device» Student Laptop / Mobile', { color: '#FFFFFF', bold: true, size: 12 });

  c += svgBox(60, 190, 240, 110, PALETTE.accentBlueLight, PALETTE.cardBorder, 6);
  c += svgText(180, 215, '«Client Runtime»', { size: 10, color: PALETTE.textSecondary });
  c += svgText(180, 235, 'Modern Web Browser', { bold: true, size: 13, color: PALETTE.accentBlue });
  c += svgText(180, 258, '• React 19 Single Page App', { size: 10, color: PALETTE.textPrimary });
  c += svgText(180, 278, '• WebWorker Image Compression', { size: 10, color: PALETTE.textPrimary });

  c += svgBox(60, 330, 240, 120, '#FFFFFF', PALETTE.cardBorder, 6);
  c += svgText(180, 355, '«Local Storage»', { size: 10, color: PALETTE.textSecondary });
  c += svgText(180, 375, 'Browser Session Cache', { bold: true, size: 12, color: PALETTE.textPrimary });
  c += svgText(180, 400, '• JWT Token in localStorage', { size: 9.5, color: PALETTE.textSecondary });
  c += svgText(180, 420, '• Active Order draft state', { size: 9.5, color: PALETTE.textSecondary });

  // Arrow Client -> Vercel Edge
  c += svgArrow(320, 380, 400, 380, PALETTE.lineDark, 2);
  c += svgText(360, 370, 'HTTPS / TLS 1.3', { size: 10, bold: true, color: PALETTE.accentBlue });

  // Node 2: Vercel Cloud Platform
  c += svgBox(400, 130, 380, 560, '#FFFFFF', PALETTE.textPrimary, 12, 2);
  c += svgBox(400, 130, 380, 40, PALETTE.textPrimary, PALETTE.textPrimary, 0);
  c += svgText(590, 156, '«Cloud Platform» Vercel Serverless Edge', { color: '#FFFFFF', bold: true, size: 12 });

  c += svgBox(420, 190, 340, 100, '#F1F5F9', PALETTE.cardBorder, 6);
  c += svgText(590, 215, '«Global Edge Network»', { size: 10, color: PALETTE.textSecondary });
  c += svgText(590, 235, 'Vercel Anycast CDN', { bold: true, size: 13, color: PALETTE.textPrimary });
  c += svgText(590, 258, 'Serves static Vite build assets (HTML, JS, CSS, WebP)', { size: 9.5, color: PALETTE.textSecondary });
  c += svgText(590, 275, 'Cache-Control: public, max-age=31536000, immutable', { size: 8.5, mono: true, color: PALETTE.accentEmerald });

  c += svgBox(420, 320, 340, 160, PALETTE.accentPurpleLight, PALETTE.accentPurple, 6);
  c += svgText(590, 345, '«Serverless Execution Runtime»', { size: 10, color: PALETTE.accentPurple, bold: true });
  c += svgText(590, 368, 'Node.js 20.x Lambda Environment', { bold: true, size: 13, color: PALETTE.textPrimary });
  c += svgText(590, 395, '• Express 4.x Application Pipeline', { size: 10, color: PALETTE.textPrimary });
  c += svgText(590, 415, '• PDFKit Vector Graphics Engine', { size: 10, color: PALETTE.textPrimary });
  c += svgText(590, 435, '• Multer In-Memory Buffer Streamer', { size: 10, color: PALETTE.textPrimary });
  c += svgText(590, 455, '• Stateless per-request auto-scaling', { size: 10, bold: true, color: PALETTE.accentPurple });

  c += svgBox(420, 500, 340, 160, PALETTE.accentAmberLight, PALETTE.accentAmber, 6);
  c += svgText(590, 525, '«Local Fallback / Standalone Node»', { size: 10, color: PALETTE.accentAmber, bold: true });
  c += svgText(590, 545, 'Dual-Mode Operation (START_SERVERS.bat)', { bold: true, size: 11.5, color: PALETTE.textPrimary });
  c += svgText(590, 570, '• Runs Express on localhost:5000', { size: 9.5, color: PALETTE.textSecondary });
  c += svgText(590, 590, '• Uses file:local.db SQLite file', { size: 9.5, color: PALETTE.textSecondary });
  c += svgText(590, 610, '• Serves built Vite static files from /dist', { size: 9.5, color: PALETTE.textSecondary });
  c += svgText(590, 630, '• Automated 24h cleanupOldImages() interval', { size: 9.5, color: PALETTE.textSecondary });

  // Arrow Vercel -> Multi-Cloud Services
  c += svgArrow(780, 240, 840, 240, PALETTE.accentEmerald, 2);
  c += svgArrow(780, 400, 840, 400, PALETTE.accentPurple, 2);
  c += svgArrow(780, 580, 840, 580, PALETTE.accentAmber, 2);

  // Node 3: External Managed Cloud Nodes
  c += svgBox(840, 130, 320, 560, '#FFFFFF', PALETTE.accentEmerald, 12, 2);
  c += svgBox(840, 130, 320, 40, PALETTE.accentEmerald, PALETTE.accentEmerald, 0);
  c += svgText(1000, 156, '«Cloud Services» Dedicated Managed Providers', { color: '#FFFFFF', bold: true, size: 11 });

  c += svgBox(860, 190, 280, 120, PALETTE.accentEmeraldLight, PALETTE.accentEmerald, 6);
  c += svgText(1000, 215, '«Database as a Service»', { size: 9.5, color: PALETTE.accentEmerald, bold: true });
  c += svgText(1000, 235, 'Turso LibSQL Cloud', { bold: true, size: 13, color: PALETTE.textPrimary });
  c += svgText(1000, 258, '• Globally distributed edge replicas', { size: 9.5, color: PALETTE.textSecondary });
  c += svgText(1000, 278, '• LibSQL protocol over HTTPS/WSS', { size: 9.5, color: PALETTE.textSecondary });
  c += svgText(1000, 298, '• Automatic point-in-time recovery', { size: 9.5, color: PALETTE.textSecondary });

  c += svgBox(860, 340, 280, 120, PALETTE.accentPurpleLight, PALETTE.accentPurple, 6);
  c += svgText(1000, 365, '«Image CDN»', { size: 9.5, color: PALETTE.accentPurple, bold: true });
  c += svgText(1000, 385, 'Cloudinary Image Cloud', { bold: true, size: 13, color: PALETTE.textPrimary });
  c += svgText(1000, 408, '• Instant UTR screenshot optimization', { size: 9.5, color: PALETTE.textSecondary });
  c += svgText(1000, 428, '• Global CDN edge delivery for admin', { size: 9.5, color: PALETTE.textSecondary });
  c += svgText(1000, 448, '• Multi-format auto WebP conversion', { size: 9.5, color: PALETTE.textSecondary });

  c += svgBox(860, 490, 280, 170, PALETTE.accentAmberLight, PALETTE.accentAmber, 6);
  c += svgText(1000, 515, '«Document & File Archive»', { size: 9.5, color: PALETTE.accentAmber, bold: true });
  c += svgText(1000, 535, 'Google Drive API Workspace', { bold: true, size: 13, color: PALETTE.textPrimary });
  c += svgText(1000, 560, '• Authenticated via Service Account', { size: 9.5, color: PALETTE.textSecondary });
  c += svgText(1000, 580, '• Nested Folder structure per Date & Order', { size: 9.5, color: PALETTE.textSecondary });
  c += svgText(1000, 600, '• Full-resolution customer photo storage', { size: 9.5, color: PALETTE.textSecondary });
  c += svgText(1000, 620, '• Laser-ready A4 PDF download archive', { size: 9.5, color: PALETTE.textSecondary });
  c += svgText(1000, 640, '• 1-Click ZIP export for print shop team', { size: 9.5, color: PALETTE.textSecondary });

  return wrapSvg(W, H, c, 'PolaroidSnapzz — Physical & Cloud Deployment Diagram', 'Production Topology: Client Browsers, Vercel Edge Serverless Gateway, and Specialized Third-Party Cloud Nodes');
}

// -------------------------------------------------------------
// Convert all SVGs to High-Res PNGs (1200x760 at 2x density)
// -------------------------------------------------------------
async function run() {
  const diagrams = [
    { name: '01_component_diagram', fn: generateComponentDiagram },
    { name: '02_class_diagram', fn: generateClassDiagram },
    { name: '03_sequence_diagram', fn: generateSequenceDiagram },
    { name: '04_activity_diagram_cutoff', fn: generateActivityDiagram },
    { name: '05_deployment_diagram', fn: generateDeploymentDiagram }
  ];

  console.log('Generating high-res architectural diagram PNGs...');

  for (const d of diagrams) {
    const svgStr = d.fn();
    const svgPath = path.join(outputDir, `${d.name}.svg`);
    const pngPath = path.join(outputDir, `${d.name}.png`);

    fs.writeFileSync(svgPath, svgStr, 'utf8');

    // Render 2400x1520 PNG (Retina print density)
    await sharp(Buffer.from(svgStr), { density: 150 })
      .png({ quality: 100 })
      .toFile(pngPath);

    console.log(`✓ Generated: docs/diagrams/${d.name}.png`);
  }

  console.log('All architectural diagram images generated successfully!');
}

run().catch(err => {
  console.error('Failed generating diagrams:', err);
  process.exit(1);
});
