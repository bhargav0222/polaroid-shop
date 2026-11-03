const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const sharp = require('sharp');

// Convert mm to PDF points (1 inch = 25.4 mm = 72 points)
const mmToPt = (mm) => (mm * 72) / 25.4;

/**
 * Detect whether a string contains Unicode or Emoji characters outside standard printable ASCII.
 */
function hasUnicodeOrEmoji(str) {
  if (!str || typeof str !== 'string') return false;
  return /[^\x20-\x7E]/.test(str);
}

/**
 * Render a caption with full emoji/Unicode support into a crisp transparent PNG buffer.
 */
async function renderCaptionToImage(text, widthPt, heightPt) {
  try {
    if (!text) return null;
    const escaped = String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    // 4x high resolution for crisp 300 DPI print output
    const scale = 4;
    const pixelWidth = Math.max(Math.round(widthPt * scale), 200);
    const pixelHeight = Math.max(Math.round(heightPt * scale), 40);
    const baseFont = pixelHeight * 0.45;
    const charWidthEstimate = text.length * (baseFont * 0.65);
    const fitScale = charWidthEstimate > (pixelWidth * 0.92) ? (pixelWidth * 0.92) / charWidthEstimate : 1;
    const fontSize = Math.max(Math.round(baseFont * fitScale), 16);

    const svg = `
      <svg width="${pixelWidth}" height="${pixelHeight}" xmlns="http://www.w3.org/2000/svg">
        <text
          x="50%"
          y="52%"
          dominant-baseline="central"
          text-anchor="middle"
          font-family="Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, Arial, sans-serif"
          font-size="${fontSize}"
          font-weight="600"
          fill="#1e293b"
        >${escaped}</text>
      </svg>
    `;

    return await sharp(Buffer.from(svg)).png().toBuffer();
  } catch (err) {
    console.error('Caption render error:', err);
    return null;
  }
}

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
  const isMicro = order.package_type?.toLowerCase().includes('micro') || 
                  order.package_type?.toLowerCase().includes('nano') ||
                  order.package_type?.toLowerCase().includes('phone') ||
                  order.package_type?.toLowerCase().includes('case') ||
                  order.package_type?.toLowerCase().includes('56') ||
                  order.package_type?.toLowerCase().includes('30');

  const isMedium = !isMicro && (order.package_type?.toLowerCase().includes('medium') || 
                   order.package_type?.toLowerCase().includes('9'));

  // Card dimensions
  const cardW = isMicro ? mmToPt(25) : isMedium ? mmToPt(63) : mmToPt(62);
  const cardH = isMicro ? mmToPt(32) : isMedium ? mmToPt(88) : mmToPt(68);
  const borderTop = isMicro ? mmToPt(2.0) : isMedium ? mmToPt(4.0) : mmToPt(3.5);
  const borderSide = isMicro ? mmToPt(2.0) : isMedium ? mmToPt(4.0) : mmToPt(3.5);
  const innerW = cardW - (borderSide * 2); // 21mm for micro, 55mm for mini/medium
  const innerH = isMicro ? mmToPt(22) : isMedium ? mmToPt(63) : mmToPt(48);
  const chinH = cardH - borderTop - innerH;

  const resolvedPhotos = await Promise.all(
    (photos || []).map(async (photo) => {
      const buffer = await resolvePhotoBuffer(photo, uploadsDir);
      let captionBuffer = null;
      if (photo.caption && hasUnicodeOrEmoji(photo.caption)) {
        captionBuffer = await renderCaptionToImage(photo.caption, cardW, chinH);
      }
      return {
        ...photo,
        imgBuffer: buffer,
        captionBuffer
      };
    })
  );

  return new Promise((resolve, reject) => {
    try {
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

      const isMicro = order.package_type?.toLowerCase().includes('micro') || 
                      order.package_type?.toLowerCase().includes('nano') ||
                      order.package_type?.toLowerCase().includes('phone') ||
                      order.package_type?.toLowerCase().includes('case') ||
                      order.package_type?.toLowerCase().includes('56') ||
                      order.package_type?.toLowerCase().includes('30');

      const isMedium = !isMicro && (order.package_type?.toLowerCase().includes('medium') || 
                       order.package_type?.toLowerCase().includes('9'));

      // Grid specifications (Zero-gap single-cut layout)
      const cols = isMicro ? 7 : 3;
      const rows = isMicro ? 8 : isMedium ? 3 : 4;
      const perPage = cols * rows;

      // Card dimensions
      const cardW = isMicro ? mmToPt(25) : isMedium ? mmToPt(63) : mmToPt(62);
      const cardH = isMicro ? mmToPt(32) : isMedium ? mmToPt(88) : mmToPt(68);
      const borderTop = isMicro ? mmToPt(2.0) : isMedium ? mmToPt(4.0) : mmToPt(3.5);
      const borderSide = isMicro ? mmToPt(2.0) : isMedium ? mmToPt(4.0) : mmToPt(3.5);
      const innerW = cardW - (borderSide * 2); // 21mm for micro, 55mm for mini/medium
      const innerH = isMicro ? mmToPt(22) : isMedium ? mmToPt(63) : mmToPt(48);

      // ZERO GAP between cards: single straight cut separates two cards!
      const totalGridW = cols * cardW;
      const totalGridH = rows * cardH;

      const startX = (pageW - totalGridW) / 2;
      const startY = (pageH - totalGridH) / 2;

      // Function to draw dark alignment guide marks in the outer margins
      const drawAlignmentCropMarks = () => {
        doc.save();
        const markLen = mmToPt(isMicro ? 5.5 : 7.5); // Visible tick mark
        const markGap = mmToPt(1.5); // 1.5 mm offset from card edge
        doc.lineWidth(0.85).strokeColor('#0f172a'); // Crisp, dark slate guide line

        // Vertical cut guide marks (at every column boundary: 0, 1, 2, 3)
        for (let c = 0; c <= cols; c++) {
          const x = startX + c * cardW;
          // Top margin tick mark
          doc.moveTo(x, startY - markGap - markLen)
             .lineTo(x, startY - markGap)
             .stroke();
          // Bottom margin tick mark
          doc.moveTo(x, startY + totalGridH + markGap)
             .lineTo(x, startY + totalGridH + markGap + markLen)
             .stroke();
        }

        // Horizontal cut guide marks (at every row boundary: 0, 1, 2, ... rows)
        for (let r = 0; r <= rows; r++) {
          const y = startY + r * cardH;
          // Left margin tick mark
          doc.moveTo(startX - markGap - markLen, y)
             .lineTo(startX - markGap, y)
             .stroke();
          // Right margin tick mark
          doc.moveTo(startX + totalGridW + markGap, y)
             .lineTo(startX + totalGridW + markGap + markLen, y)
             .stroke();
        }

        doc.restore();
      };

      // Draw alignment crop marks on the first page
      drawAlignmentCropMarks();

      resolvedPhotos.forEach((photo, idx) => {
        if (idx > 0 && idx % perPage === 0) {
          doc.addPage();
          drawAlignmentCropMarks();
        }

        const pageIdx = idx % perPage;
        const col = pageIdx % cols;
        const row = Math.floor(pageIdx / cols);

        const cardX = startX + col * cardW;
        const cardY = startY + row * cardH;

        // 1. Draw Outer Polaroid White Card with subtle shared cutting boundary
        doc.rect(cardX, cardY, cardW, cardH)
           .lineWidth(0.35)
           .fillAndStroke('#ffffff', '#cbd5e1');

        // 2. Draw Inner Photo with exact edge-to-edge cover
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

        // Inner photo border
        doc.rect(imgX, imgY, innerW, innerH)
           .lineWidth(0.5)
           .stroke('#e2e8f0');

        // 3. Optional Caption in bottom chin
        if (photo.caption) {
          if (photo.captionBuffer) {
            try {
              const capH = chinH * 0.78;
              const capY = cardY + borderTop + innerH + (chinH - capH) / 2;
              doc.image(photo.captionBuffer, cardX, capY, {
                width: cardW,
                height: capH,
                fit: [cardW, capH],
                align: 'center',
                valign: 'center'
              });
            } catch (err) {
              doc.fillColor('#1e293b')
                 .fontSize(isMicro ? 5 : isMedium ? 9 : 8)
                 .text(photo.caption, cardX, cardY + borderTop + innerH + mmToPt(isMicro ? 1.5 : isMedium ? 4 : 3), {
                   width: cardW,
                   align: 'center'
                 });
            }
          } else {
            doc.fillColor('#1e293b')
               .fontSize(isMicro ? 5 : isMedium ? 9 : 8)
               .text(photo.caption, cardX, cardY + borderTop + innerH + mmToPt(isMicro ? 1.5 : isMedium ? 4 : 3), {
                 width: cardW,
                 align: 'center'
               });
          }
        }
      });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateOrderA4Pdf
};
