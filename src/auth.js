const crypto = require('crypto');
const { sessionSecret, adminPassword } = require('./config');

const cookieName = 'qr_checkin_admin';

function sign(value) {
  return crypto.createHmac('sha256', sessionSecret).update(value).digest('base64url');
}

function parseCookies(header = '') {
  return Object.fromEntries(
    header
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf('=');
        return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
      })
  );
}

function issueSession(res) {
  const value = `admin.${Date.now()}`;
  const cookieValue = `${value}.${sign(value)}`;
  res.setHeader(
    'Set-Cookie',
    `${cookieName}=${encodeURIComponent(cookieValue)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400`
  );
}

function clearSession(res) {
  res.setHeader('Set-Cookie', `${cookieName}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

function isLoggedIn(req) {
  const raw = parseCookies(req.headers.cookie || '')[cookieName];
  if (!raw) return false;
  const lastDot = raw.lastIndexOf('.');
  if (lastDot === -1) return false;
  const value = raw.slice(0, lastDot);
  const mac = raw.slice(lastDot + 1);
  const expected = sign(value);
  if (mac.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected));
}

function requireAdmin(req, res, next) {
  if (isLoggedIn(req)) return next();
  return res.status(401).json({ error: 'Admin login required' });
}

function login(req, res) {
  if (String(req.body.password || '') !== adminPassword) {
    return res.status(401).json({ error: 'Invalid password' });
  }
  issueSession(res);
  return res.json({ ok: true });
}

module.exports = {
  clearSession,
  isLoggedIn,
  login,
  requireAdmin
};
