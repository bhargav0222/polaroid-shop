/**
 * googleDrive.js
 * Google Drive integration for Polaroid Shop using a Service Account.
 *
 * Required env vars:
 *   GOOGLE_SERVICE_ACCOUNT_JSON  – full service account JSON as a string
 *   GOOGLE_DRIVE_FOLDER_ID       – ID of the root "PolaroidSnapzz Orders" folder
 */

const { google } = require('googleapis');
const { Readable } = require('stream');

// ---------------------------------------------------------------------------
// Internal state
// ---------------------------------------------------------------------------

/** @type {import('googleapis').drive_v3.Drive | null} */
let driveClient = null;

/**
 * Cache for folder IDs so we don't recreate the same folders on every request.
 * Key: folder name (or composite key), Value: Drive folder ID
 * @type {Map<string, string>}
 */
const folderCache = new Map();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Convert a Buffer to a Node.js Readable stream (required by the Drive API).
 * @param {Buffer} buffer
 * @returns {Readable}
 */
function bufferToStream(buffer) {
  const readable = new Readable();
  readable.push(buffer);
  readable.push(null);
  return readable;
}

/**
 * Grant public read access to a Drive file/folder.
 * @param {string} fileId
 */
async function makePublic(fileId) {
  await driveClient.permissions.create({
    fileId,
    requestBody: {
      role: 'reader',
      type: 'anyone',
    },
  });
}

// ---------------------------------------------------------------------------
// Exported functions
// ---------------------------------------------------------------------------

/**
 * Initialize the Google Drive client using the service account credentials
 * stored in GOOGLE_SERVICE_ACCOUNT_JSON.
 *
 * Safe to call multiple times – subsequent calls are no-ops if already
 * initialized.
 *
 * @returns {boolean} true if Drive is available, false if running in mock mode.
 */
async function initDrive() {
  if (driveClient) return true; // already initialised

  const credentialsJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;

  if (!credentialsJson) {
    console.warn(
      '[GoogleDrive] WARNING: GOOGLE_SERVICE_ACCOUNT_JSON is not set. ' +
        'Running in mock mode – Drive uploads will be skipped.'
    );
    return false;
  }

  try {
    const credentials = JSON.parse(credentialsJson);

    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/drive'],
    });

    driveClient = google.drive({ version: 'v3', auth });
    console.log('[GoogleDrive] Drive client initialised successfully.');
    return true;
  } catch (err) {
    console.error('[GoogleDrive] Failed to initialise Drive client:', err.message);
    driveClient = null;
    return false;
  }
}

/**
 * Create a folder in Google Drive.
 *
 * @param {string} name       – Folder display name
 * @param {string} parentId   – ID of the parent folder
 * @returns {Promise<string>} The new folder's ID
 */
async function createDriveFolder(name, parentId) {
  if (!driveClient) {
    console.warn(`[GoogleDrive] Mock: createDriveFolder("${name}")`);
    return `mock-folder-${Date.now()}`;
  }

  const response = await driveClient.files.create({
    requestBody: {
      name,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [parentId],
    },
    fields: 'id',
  });

  const folderId = response.data.id;
  console.log(`[GoogleDrive] Created folder "${name}" → ${folderId}`);
  return folderId;
}

/**
 * Upload a file buffer to Google Drive.
 *
 * @param {Buffer} fileBuffer
 * @param {string} fileName
 * @param {string} mimeType
 * @param {string} parentFolderId
 * @returns {Promise<{ id: string, webViewLink: string }>}
 */
async function uploadFileToDrive(fileBuffer, fileName, mimeType, parentFolderId) {
  if (!driveClient) {
    console.warn(`[GoogleDrive] Mock: uploadFileToDrive("${fileName}")`);
    return {
      id: `mock-file-${Date.now()}`,
      webViewLink: `https://mock.drive.google.com/file/${fileName}`,
    };
  }

  const response = await driveClient.files.create({
    uploadType: 'multipart',
    requestBody: {
      name: fileName,
      mimeType,
      parents: [parentFolderId],
    },
    media: {
      mimeType,
      body: bufferToStream(fileBuffer),
    },
    fields: 'id, webViewLink',
  });

  const { id, webViewLink } = response.data;

  // Make the file publicly readable
  await makePublic(id);

  console.log(`[GoogleDrive] Uploaded "${fileName}" → ${id}`);
  return { id, webViewLink };
}

/**
 * Create the standard order folder structure inside Google Drive:
 *
 *   <root PolaroidSnapzz Orders folder>/
 *     <dateStr>/                         ← cached per date
 *       <POL-{orderId}_{customerName}/   ← order-specific folder
 *
 * @param {string} orderId        – e.g. "123456"
 * @param {string} customerName   – e.g. "John Doe"
 * @param {string} dateStr        – e.g. "2026-09-24"
 * @returns {Promise<string>}     The order folder ID
 */
async function createOrderFolder(orderId, customerName, dateStr) {
  if (!driveClient) {
    console.warn(`[GoogleDrive] Mock: createOrderFolder(${orderId})`);
    return `mock-order-folder-${orderId}`;
  }

  const rootFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
  if (!rootFolderId) {
    throw new Error('[GoogleDrive] GOOGLE_DRIVE_FOLDER_ID env var is not set.');
  }

  // ── 1. Date folder (cached) ──────────────────────────────────────────────
  const dateCacheKey = `date::${dateStr}`;
  let dateFolderId = folderCache.get(dateCacheKey);

  if (!dateFolderId) {
    // Check if the date folder already exists in Drive to avoid duplicates
    const existingDate = await driveClient.files.list({
      q: `name='${dateStr}' and '${rootFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
      fields: 'files(id)',
      pageSize: 1,
    });

    if (existingDate.data.files && existingDate.data.files.length > 0) {
      dateFolderId = existingDate.data.files[0].id;
      console.log(`[GoogleDrive] Reusing existing date folder "${dateStr}" → ${dateFolderId}`);
    } else {
      dateFolderId = await createDriveFolder(dateStr, rootFolderId);
    }

    folderCache.set(dateCacheKey, dateFolderId);
  }

  // ── 2. Order folder (always new) ─────────────────────────────────────────
  // Sanitise customer name: replace spaces/special chars with underscores
  const safeName = customerName.replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  const cleanPrefix = orderId.startsWith('POL-') ? orderId : `POL-${orderId}`;
  const orderFolderName = `${cleanPrefix}_${safeName}`;

  const orderFolderId = await createDriveFolder(orderFolderName, dateFolderId);

  // Make the order folder publicly viewable so shared links work
  await makePublic(orderFolderId);

  return orderFolderId;
}

/**
 * Upload a customer photo to the order folder.
 *
 * @param {Buffer} fileBuffer
 * @param {string} fileName
 * @param {string} orderFolderId
 * @returns {Promise<{ id: string, webViewLink: string }>}
 */
async function uploadPhotoToDrive(fileBuffer, fileName, orderFolderId) {
  // Determine a reasonable MIME type from the file extension
  const ext = fileName.split('.').pop().toLowerCase();
  const mimeMap = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    heic: 'image/heic',
    heif: 'image/heif',
  };
  const mimeType = mimeMap[ext] || 'image/jpeg';

  return uploadFileToDrive(fileBuffer, fileName, mimeType, orderFolderId);
}

/**
 * Upload a screenshot (PNG) to the order folder.
 *
 * @param {Buffer} fileBuffer
 * @param {string} fileName
 * @param {string} orderFolderId
 * @returns {Promise<{ id: string, webViewLink: string }>}
 */
async function uploadScreenshotToDrive(fileBuffer, fileName, orderFolderId) {
  return uploadFileToDrive(fileBuffer, fileName, 'image/png', orderFolderId);
}

/**
 * Upload a PDF to the order folder.
 *
 * @param {Buffer} pdfBuffer
 * @param {string} orderId       – used to generate the file name
 * @param {string} orderFolderId
 * @returns {Promise<{ id: string, webViewLink: string }>}
 */
async function uploadPDFToDrive(pdfBuffer, orderId, orderFolderId) {
  const fileName = `POL-${orderId}_order.pdf`;
  return uploadFileToDrive(pdfBuffer, fileName, 'application/pdf', orderFolderId);
}

// ---------------------------------------------------------------------------

module.exports = {
  initDrive,
  createDriveFolder,
  uploadFileToDrive,
  createOrderFolder,
  uploadPhotoToDrive,
  uploadScreenshotToDrive,
  uploadPDFToDrive,
};
