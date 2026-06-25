const path = require('path');
const crypto = require('crypto');

const rootDir = path.resolve(__dirname, '..');
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(rootDir, 'data');
const publicDir = path.join(rootDir, 'public');

module.exports = {
  rootDir,
  dataDir,
  publicDir,
  dbPath: path.join(dataDir, 'checkin.sqlite'),
  port: Number(process.env.PORT || 3000),
  adminPassword: process.env.ADMIN_PASSWORD || 'change-this-password',
  sessionSecret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  eventName: process.env.EVENT_NAME || "Fola's Birthday Party",
  guestPrefix: process.env.GUEST_ID_PREFIX || 'BD'
};
