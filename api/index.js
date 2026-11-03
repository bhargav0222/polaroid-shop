// Vercel Serverless Entry Point
// This file is what Vercel calls for every /api/* request.
// It initializes the DB once and exports the Express app.

const { initDatabase, cleanupOldImages } = require('../server/database');
const app = require('../server/index');

let dbReady = false;

module.exports = async (req, res) => {
  if (!dbReady) {
    await initDatabase();
    dbReady = true;
    // Run cleanup once on cold start
    cleanupOldImages().catch(() => {});
  }
  return app(req, res);
};

module.exports.config = {
  api: {
    bodyParser: false,
    responseLimit: false,
  },
};
