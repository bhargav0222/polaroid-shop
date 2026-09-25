const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

// Convert mm to PDF points (1 inch = 25.4 mm = 72 points)
const mmToPt = (mm) => (mm * 72) / 25.4;

/**
 * Fetch a remote image URL and return its binary Buffer.
 */
function fetchBuffer(url) {
  return new Promise((resolve) => {
    try {
      const client = url.startsWith('https') ? https : http;
      client.get(url, (res) => {
        if (res.statusCode !== 200) return resolve(null);
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => resolve(Buffer.concat(chunks)));
        res.on('error', () => resolve(null));
      }).on('error', () => resolve(null));
    } catch {
      resolve(null);
    }
  });
}

/**
 * Resolve an image photo object into a Buffer or file path.
 */
async function resolvePhotoBuffer(photo, uploadsDir) {
  if (!photo) return null;
  
  // 1. Direct in-memory buffer (from order upload)
  if (photo.buffer && Buffer.isBuffer(photo.buffer)) {
    return photo.buffer;
  }

  // 2. Cloudinary URL or remote link
  const urlCandidate = photo.cloudinaryUrl || (typeof photo.filename === 'string' && photo.filename.startsWith('http') ? photo.filename : null);
  if (urlCandidate) {
    const fetched = await fetchBuffer(urlCandidate);
    if (fetched) return fetched;
  }

  // 3. Local filesystem fallback (if uploadsDir is configured)
  if (uploadsDir && photo.filename && typeof photo.filename === 'string' && !photo.filename.startsWith('http')) {
    try {
      const localPath = path.join(uploadsDir, photo.filename);
      if (fs.existsSync(localPath)) {
        return fs.readFileSync(localPath);
      }
    } catch {
      // Ignore filesystem error
    }
  }

  return null;
}

/**
 * Generate a 300 DPI print-ready A4 PDF document for an order.
 * Classic Polaroid proportions:
 * - Minimal thin borders on Top, Left, and Right
 * - Wide, iconic thick "chin" border on the Bottom for captions/handwriting
 * - Edge-to-edge photo coverage inside the inner frame (no interior letterboxing)
 */
async function generateOrderA4Pdf(order, photos = [], uploadsDir = null) {
  const resolvedPhotos = await Promise.all(
    (photos || []).map(async (photo) => {
      const buffer = await resolvePhotoBuffer(photo, uploadsDir);
      return {
        ...photo,
        imgBuffer: buffer
      };
    })
  );

  return new Promise((resolve, reject) => {
    try {
      const isSmall = order.package_type?.toLowerCase().includes('small') || 
                      order.package_type?.toLowerCase().includes('mini') || 
                      (order.package_quantity && order.package_quantity >= 12);

      // A4 Page Dimensions in points: 210mm x 297mm
      const pageW = mmToPt(210);
      const pageH = mmToPt(297);

      const doc = new PDFDocument({
        size: 'A4',
        margin: 0,
        info: {
          Title: `Polaroid_Print_Sheet_${order.id || 'Order'}`,
          Author: 'PolaroidSnapzz Print Studio'
        }
      });

      const buffers = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      if (!resolvedPhotos || resolvedPhotos.length === 0) {
        doc.fontSize(14).text('No photos found for this order.', 50, 50);
        doc.end();
        return;
      }

      if (isSmall) {
        // =========================================================================
        // TEMPLATE A: Mini Polaroid (12 per A4 sheet)
        // Grid: 3 columns x 4 rows
        // Card Cut Size: 62mm (W) x 68mm (H)
        // Top border: 3.5mm (thin)
        // Left & Right borders: 3.5mm (thin)
        // Inner Photo Area: 55mm (W) x 48mm (H)
        // Bottom border ("Chin"): 16.5mm (prominent signature polaroid bottom)
        // =========================================================================
        const cols = 3;
        const rows = 4;
        const perPage = cols * rows;

        const cardW = mmToPt(62);
        const cardH = mmToPt(68);
        const borderTop = mmToPt(3.5);
        const borderSide = mmToPt(3.5);
        const innerW = cardW - (borderSide * 2); // 55mm
        const innerH = mmToPt(48);
        const bottomChin = cardH - borderTop - innerH; // 16.5mm

        const gapX = mmToPt(5);
        const gapY = mmToPt(3.5);

        const totalGridW = cols * cardW + (cols - 1) * gapX;
        const totalGridH = rows * cardH + (rows - 1) * gapY;

        const startX = (pageW - totalGridW) / 2;
        const startY = (pageH - totalGridH) / 2;

        resolvedPhotos.forEach((photo, idx) => {
          if (idx > 0 && idx % perPage === 0) {
            doc.addPage();
          }

          const pageIdx = idx % perPage;
          const col = pageIdx % cols;
          const row = Math.floor(pageIdx / cols);

          const cardX = startX + col * (cardW + gapX);
          const cardY = startY + row * (cardH + gapY);

          // 1. Draw Outer Polaroid White Card with light cutting guideline
          doc.rect(cardX, cardY, cardW, cardH)
             .fillAndStroke('#ffffff', '#cbd5e1');

          // 2. Draw Inner Photo with exact edge-to-edge cover (no interior white space)
          const imgX = cardX + borderSide;
          const imgY = cardY + borderTop;

          if (photo.imgBuffer) {
            try {
              doc.save();
              doc.rect(imgX, imgY, innerW, innerH).clip();
              doc.image(photo.imgBuffer, imgX, imgY, {
                cover: [innerW, innerH],
                align: 'center',
                valign: 'center'
              });
              doc.restore();
            } catch {
              doc.rect(imgX, imgY, innerW, innerH).fill('#e2e8f0');
            }
          } else {
            doc.rect(imgX, imgY, innerW, innerH).fill('#f8fafc');
          }

          // Thin border around photo for authentic photographic edge
          doc.rect(imgX, imgY, innerW, innerH)
             .lineWidth(0.5)
             .stroke('#e2e8f0');

          // 3. Optional Caption in the signature bottom chin
          if (photo.caption) {
            doc.fillColor('#1e293b')
               .fontSize(8)
               .text(photo.caption, cardX, cardY + borderTop + innerH + mmToPt(3), {
                 width: cardW,
                 align: 'center'
               });
          }
        });

      } else {
        // =========================================================================
        // TEMPLATE B: Large Polaroid (6 per A4 sheet)
        // Grid: 2 columns x 3 rows
        // Card Cut Size: 88mm (W) x 94mm (H) (~3.5" x 3.7")
        // Top border: 5mm (thin)
        // Left & Right borders: 5mm (thin)
        // Inner Photo Area: 78mm (W) x 68mm (H)
        // Bottom border ("Chin"): 21mm (authentic classic wide chin)
        // =========================================================================
        const cols = 2;
        const rows = 3;
        const perPage = cols * rows;

        const cardW = mmToPt(88);
        const cardH = mmToPt(94);
        const borderTop = mmToPt(5);
        const borderSide = mmToPt(5);
        const innerW = cardW - (borderSide * 2); // 78mm
        const innerH = mmToPt(68);
        const bottomChin = cardH - borderTop - innerH; // 21mm

        const gapX = mmToPt(10);
        const gapY = mmToPt(3.5);

        const totalGridW = cols * cardW + (cols - 1) * gapX;
        const totalGridH = rows * cardH + (rows - 1) * gapY;

        const startX = (pageW - totalGridW) / 2;
        const startY = (pageH - totalGridH) / 2;

        resolvedPhotos.forEach((photo, idx) => {
          if (idx > 0 && idx % perPage === 0) {
            doc.addPage();
          }

          const pageIdx = idx % perPage;
          const col = pageIdx % cols;
          const row = Math.floor(pageIdx / cols);

          const cardX = startX + col * (cardW + gapX);
          const cardY = startY + row * (cardH + gapY);

          // 1. Draw Outer Polaroid White Card with light cutting guideline
          doc.rect(cardX, cardY, cardW, cardH)
             .fillAndStroke('#ffffff', '#cbd5e1');

          // 2. Draw Inner Photo with exact edge-to-edge cover (no interior white space)
          const imgX = cardX + borderSide;
          const imgY = cardY + borderTop;

          if (photo.imgBuffer) {
            try {
              doc.save();
              doc.rect(imgX, imgY, innerW, innerH).clip();
              doc.image(photo.imgBuffer, imgX, imgY, {
                cover: [innerW, innerH],
                align: 'center',
                valign: 'center'
              });
              doc.restore();
            } catch {
              doc.rect(imgX, imgY, innerW, innerH).fill('#e2e8f0');
            }
          } else {
            doc.rect(imgX, imgY, innerW, innerH).fill('#f8fafc');
          }

          // Thin border around photo for authentic photographic edge
          doc.rect(imgX, imgY, innerW, innerH)
             .lineWidth(0.5)
             .stroke('#e2e8f0');

          // 3. Optional Caption in the signature bottom chin
          if (photo.caption) {
            doc.fillColor('#1e293b')
               .fontSize(9.5)
               .text(photo.caption, cardX, cardY + borderTop + innerH + mmToPt(4.5), {
                 width: cardW,
                 align: 'center'
               });
          }
        });
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateOrderA4Pdf
};
