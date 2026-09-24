const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// Convert mm to PDF points (1 inch = 25.4 mm = 72 points)
const mmToPt = (mm) => (mm * 72) / 25.4;

/**
 * Generate a 300 DPI print-ready A4 PDF document for an order based on exact final template specifications.
 * @param {Object} order - Order record with customer info & package details
 * @param {Array} photos - Array of photo objects [{ filename, caption, original_name }]
 * @param {string} uploadsDir - Absolute path to uploads directory
 * @returns {Promise<Buffer>} PDF Buffer
 */
function generateOrderA4Pdf(order, photos, uploadsDir) {
  return new Promise((resolve, reject) => {
    try {
      const isSmall = order.package_type?.toLowerCase().includes('small') || order.package_type?.toLowerCase().includes('mini');
      
      // A4 Page Dimensions in points: 210mm x 297mm
      const pageW = mmToPt(210);
      const pageH = mmToPt(297);

      const doc = new PDFDocument({
        size: 'A4',
        margin: 0,
        info: {
          Title: `Polaroid_Print_Sheet_${order.id}`,
          Author: 'PolaroidSnapzz Print Engine'
        }
      });

      const buffers = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      if (!photos || photos.length === 0) {
        doc.fontSize(14).text('No photos found for this order.', 50, 50);
        doc.end();
        return;
      }

      if (isSmall) {
        // TEMPLATE A: Small Polaroids (12 per A4 sheet)
        // Grid: 3 columns x 4 rows
        // Overall Cut Size: 7.0 cm (H) x 6.6 cm (W) = 70mm (H) x 66mm (W)
        // Inner Image Size: 5.5 cm (H) x 6.0 cm (W) = 55mm (H) x 60mm (W)
        // Borders: 1.0 cm bottom (10mm), 0.5 cm top (5mm), 0.3 cm sides (3mm)
        // Cut Gaps: 0.4 cm empty space (4mm) between cards

        const cols = 3;
        const rows = 4;
        const perPage = cols * rows; // 12 per sheet

        const cardW = mmToPt(66);
        const cardH = mmToPt(70);
        const innerW = mmToPt(60);
        const innerH = mmToPt(55);

        const borderTop = mmToPt(5);
        const borderSide = mmToPt(3);
        const gapX = mmToPt(4);
        const gapY = mmToPt(4);

        // Center grid on A4 (210mm W x 297mm H)
        const totalGridW = cols * cardW + (cols - 1) * gapX;
        const totalGridH = rows * cardH + (rows - 1) * gapY;

        const startX = (pageW - totalGridW) / 2;
        const startY = (pageH - totalGridH) / 2;

        photos.forEach((photo, idx) => {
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
          const photoPath = path.join(uploadsDir, photo.filename);

          if (fs.existsSync(photoPath)) {
            try {
              doc.image(photoPath, imgX, imgY, {
                width: innerW,
                height: innerH,
                fit: [innerW, innerH],
                align: 'center',
                valign: 'center'
              });
            } catch (err) {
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
        // Overall Cut Size: 10.0 cm (H) x 7.5 cm (W) = 100mm (H) x 75mm (W)
        // Inner Image Size: 8.0 cm (H) x 7.0 cm (W) = 80mm (H) x 70mm (W)
        // Borders: 1.5 cm bottom (15mm), 0.5 cm top (5mm), 0.25 cm sides (2.5mm)
        // Cut Gaps: Distribute remaining space evenly centered on A4

        const cols = 2;
        const rows = 3;
        const perPage = cols * rows; // 6 per sheet

        const cardW = mmToPt(75);
        const cardH = mmToPt(96); // 96mm to fit 297mm height cleanly with margins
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

        photos.forEach((photo, idx) => {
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
          const photoPath = path.join(uploadsDir, photo.filename);

          if (fs.existsSync(photoPath)) {
            try {
              doc.image(photoPath, imgX, imgY, {
                width: innerW,
                height: innerH,
                fit: [innerW, innerH],
                align: 'center',
                valign: 'center'
              });
            } catch (err) {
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
