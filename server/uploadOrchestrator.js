/**
 * uploadOrchestrator.js
 * Coordinates all Google Drive upload operations for a single Polaroid order.
 */

const {
  initDrive,
  createOrderFolder,
  uploadPhotoToDrive,
  uploadScreenshotToDrive,
  uploadPDFToDrive,
} = require('./googleDrive');

// ---------------------------------------------------------------------------

/**
 * Run all Drive uploads for one order and return collected links.
 *
 * @param {string}   orderId           – e.g. "123456"
 * @param {string}   customerName      – e.g. "John Doe"
 * @param {Array<{
 *   buffer: Buffer,
 *   originalName: string,
 *   mimeType: string
 * }>}              photos             – customer uploaded photos
 * @param {Buffer}   screenshotBuffer  – PNG screenshot buffer
 * @param {string}   screenshotName    – file name for the screenshot
 * @param {Buffer}   pdfBuffer         – A4 PDF buffer
 *
 * @returns {Promise<{
 *   driveFolderLink: string,
 *   photoLinks: string[],
 *   screenshotLink: string,
 *   pdfLink: string,
 * }>}
 */
async function orchestrateOrderUploads(
  orderId,
  customerName,
  photos,
  screenshotBuffer,
  screenshotName,
  pdfBuffer
) {
  // ── Ensure the Drive client is ready ──────────────────────────────────────
  const driveReady = await initDrive();

  // Build the date string for the folder structure (YYYY-MM-DD, local time)
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10); // "2026-09-24"

  // ── 1. Create order folder structure ─────────────────────────────────────
  let orderFolderId;
  let driveFolderLink;

  try {
    orderFolderId = await createOrderFolder(orderId, customerName, dateStr);

    if (driveReady) {
      // Build a human-friendly web link to the folder
      driveFolderLink = `https://drive.google.com/drive/folders/${orderFolderId}`;
    } else {
      driveFolderLink = `https://mock.drive.google.com/drive/folders/${orderFolderId}`;
    }

    console.log(`[Orchestrator] Order folder ready: ${driveFolderLink}`);
  } catch (err) {
    console.error('[Orchestrator] Failed to create order folder:', err.message);
    throw err;
  }

  // ── 2. Upload photos (in parallel) ───────────────────────────────────────
  const photoLinks = [];

  if (photos && photos.length > 0) {
    const photoResults = await Promise.allSettled(
      photos.map(({ buffer, originalName, mimeType }) =>
        uploadPhotoToDrive(buffer, originalName, orderFolderId)
      )
    );

    for (let i = 0; i < photoResults.length; i++) {
      const result = photoResults[i];
      if (result.status === 'fulfilled') {
        photoLinks.push(result.value.webViewLink);
      } else {
        console.error(
          `[Orchestrator] Failed to upload photo "${photos[i].originalName}":`,
          result.reason?.message
        );
        // Push null so the caller knows which slot failed
        photoLinks.push(null);
      }
    }
  }

  console.log(`[Orchestrator] Uploaded ${photoLinks.filter(Boolean).length}/${photos?.length ?? 0} photo(s).`);

  // ── 3. Upload screenshot ──────────────────────────────────────────────────
  let screenshotLink = null;

  try {
    const screenshotResult = await uploadScreenshotToDrive(
      screenshotBuffer,
      screenshotName,
      orderFolderId
    );
    screenshotLink = screenshotResult.webViewLink;
    console.log('[Orchestrator] Screenshot uploaded:', screenshotLink);
  } catch (err) {
    console.error('[Orchestrator] Failed to upload screenshot:', err.message);
    // Non-fatal – continue with remaining uploads
  }

  // ── 4. Upload PDF ─────────────────────────────────────────────────────────
  let pdfLink = null;

  try {
    const pdfResult = await uploadPDFToDrive(pdfBuffer, orderId, orderFolderId);
    pdfLink = pdfResult.webViewLink;
    console.log('[Orchestrator] PDF uploaded:', pdfLink);
  } catch (err) {
    console.error('[Orchestrator] Failed to upload PDF:', err.message);
    // Non-fatal – return what we have
  }

  // ── 5. Return collected links ─────────────────────────────────────────────
  return {
    driveFolderLink,
    photoLinks,
    screenshotLink,
    pdfLink,
  };
}

// ---------------------------------------------------------------------------

module.exports = { orchestrateOrderUploads };
