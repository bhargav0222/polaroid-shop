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
 * @param {Object} order - Order record with customer info & package details
 * @param {Array} photos - Array of photo objects [{ buffer, filename, caption, original_name }]
 * @param {string|null} uploadsDir - Optional local path
 * @returns {Promise<Buffer>} PDF Buffer
 */
async function generateOrderA4Pdf(order, photos = [], uploadsDir = null) {
  // Pre-resolve all photo buffers asynchronously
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
          Author: 'PolaroidSnapzz Print Engine'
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
        // TEMPLATE A: Small Polaroids (12 per A4 sheet)
        // Grid: 3 columns x 4 rows
        const cols = 3;
        const rows = 4;
        const perPage = cols * rows;

        const cardW = mmToPt(66);
        const cardH = mmToPt(70);
        const innerW = mmToPt(60);
        const innerH = mmToPt(55);

        const borderTop = mmToPt(5);
        const borderSide = mmToPt(3);

        const gapX = mmToPt(4);
        const gapY = mmToPt(3);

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

          // Draw Outer Cut Box (White Card with light cut border)
          doc.rect(cardX, cardY, cardW, cardH)
             .fillAndStroke('#ffffff', '#cbd5e1');

          // Draw Inner Image
          const imgX = cardX + borderSide;
          const imgY = cardY + borderTop;

          if (photo.imgBuffer) {
            try {
              doc.image(photo.imgBuffer, imgX, imgY, {
                width: innerW,
                height: innerH,
                fit: [innerW, innerH],
                align: 'center',
                valign: 'center'
              });
            } catch {
              doc.rect(imgX, imgY, innerW, innerH).fill('#e2e8f0');
            }
          } else {
            doc.rect(imgX, imgY, innerW, innerH).fill('#f1f5f9');
          }

          // Optional caption inside bottom 10mm border
          if (photo.caption) {
            doc.fillColor('#1e293b')
               .fontSize(8)
               .text(photo.caption, cardX, cardY + cardH - mmToPt(8), {
                 width: cardW,
                 align: 'center'
               });
          }
        });

      } else {
        // TEMPLATE B: Large Polaroids (6 per A4 sheet)
        // Grid: 2 columns x 3 rows
        const cols = 2;
        const rows = 3;
        const perPage = cols * rows;

        const cardW = mmToPt(75);
        const cardH = mmToPt(96);
        const innerW = mmToPt(70);
        const innerH = mmToPt(80);

        const borderTop = mmToPt(5);
        const borderSide = mmToPt(2.5);

        const gapX = mmToPt(16);
        const gapY = mmToPt(3);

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

          // Draw Outer Cut Box (White Card with light cut line)
          doc.rect(cardX, cardY, cardW, cardH)
             .fillAndStroke('#ffffff', '#cbd5e1');

          // Draw Inner Image
          const imgX = cardX + borderSide;
          const imgY = cardY + borderTop;

          if (photo.imgBuffer) {
            try {
              doc.image(photo.imgBuffer, imgX, imgY, {
                width: innerW,
                height: innerH,
                fit: [innerW, innerH],
                align: 'center',
                valign: 'center'
              });
            } catch {
              doc.rect(imgX, imgY, innerW, innerH).fill('#e2e8f0');
            }
          } else {
            doc.rect(imgX, imgY, innerW, innerH).fill('#f1f5f9');
          }

          // Optional caption inside bottom 15mm border
          if (photo.caption) {
            doc.fillColor('#1e293b')
               .fontSize(9)
               .text(photo.caption, cardX, cardY + cardH - mmToPt(11), {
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
