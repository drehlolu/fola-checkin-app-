const fs = require('fs');
const initSqlJs = require('sql.js');
const crypto = require('crypto');
const { dbPath, dataDir, rootDir, eventName, guestPrefix } = require('./config');

let db;
let SQL;

function persist(database) {
  fs.writeFileSync(dbPath, Buffer.from(database.export()));
}

function run(database, sql, params = []) {
  database.run(sql, params);
  persist(database);
  return { changes: database.getRowsModified() };
}

function get(database, sql, params = []) {
  const stmt = database.prepare(sql);
  stmt.bind(params);
  const row = stmt.step() ? stmt.getAsObject() : undefined;
  stmt.free();
  return row;
}

function all(database, sql, params = []) {
  const stmt = database.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function attachHelpers(database) {
  database.runAsync = async (sql, ...params) => run(database, sql, params);
  database.getAsync = async (sql, ...params) => get(database, sql, params);
  database.allAsync = async (sql, ...params) => all(database, sql, params);
  return database;
}

async function getDb() {
  if (db) return db;
  fs.mkdirSync(dataDir, { recursive: true });
  SQL = SQL || await initSqlJs();
  db = attachHelpers(fs.existsSync(dbPath)
    ? new SQL.Database(fs.readFileSync(dbPath))
    : new SQL.Database());
  db.run(fs.readFileSync(`${rootDir}/database/schema.sql`, 'utf8'));
  run(db, 'INSERT OR IGNORE INTO events (id, name) VALUES (1, ?)', [eventName]);
  return db;
}

function makeToken() {
  return crypto.randomBytes(24).toString('base64url');
}

async function nextGuestId(database) {
  const row = await database.getAsync(
    'SELECT guest_id FROM guests WHERE guest_id LIKE ? ORDER BY guest_id DESC LIMIT 1',
    `${guestPrefix}%`
  );
  const next = row ? Number(String(row.guest_id).replace(guestPrefix, '')) + 1 : 1;
  return `${guestPrefix}${String(next).padStart(3, '0')}`;
}

async function addGuest({ fullName, phone = '', invitationNumber = '' }) {
  const database = await getDb();
  const guestId = await nextGuestId(database);
  const token = makeToken();
  await database.runAsync(
    `INSERT INTO guests (guest_id, full_name, phone, invitation_number, token)
     VALUES (?, ?, ?, ?, ?)`,
    guestId,
    fullName.trim(),
    phone || '',
    invitationNumber || '',
    token
  );
  return database.getAsync('SELECT * FROM guests WHERE guest_id = ?', guestId);
}

async function checkInByToken(token) {
  const database = await getDb();
  const checkedAt = new Date().toISOString();
  database.run('BEGIN TRANSACTION');
  database.run(
    `UPDATE guests
     SET status = 'checked_in', checked_in_at = ?, updated_at = datetime('now')
     WHERE token = ? AND status = 'not_checked_in'`,
    [checkedAt, token]
  );
  const result = { changes: database.getRowsModified() };
  database.run('COMMIT');
  persist(database);

  const guest = await database.getAsync(
    'SELECT guest_id, full_name, status, checked_in_at FROM guests WHERE token = ?',
    token
  );

  if (!guest) return { outcome: 'invalid' };
  if (result.changes === 1) return { outcome: 'success', guest };
  return { outcome: 'already_checked_in', guest };
}

module.exports = {
  getDb,
  addGuest,
  checkInByToken,
  makeToken
};
