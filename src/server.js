require('dotenv/config');

const express = require('express');
const path = require('path');
const multer = require('multer');
const qrcode = require('qrcode');
const XLSX = require('xlsx');
const archiver = require('archiver');
const { parseString } = require('@fast-csv/parse');
const { publicDir, rootDir, port, eventName } = require('./config');
const { getDb, addGuest, checkInByToken } = require('./db');
const { clearSession, isLoggedIn, login, requireAdmin } = require('./auth');

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/vendor/html5-qrcode', express.static(path.join(rootDir, 'node_modules/html5-qrcode')));
app.get('/vendor/html5-qrcode/html5-qrcode.min.js', (req, res) => {
  res.sendFile(path.join(rootDir, 'node_modules/html5-qrcode/html5-qrcode.min.js'));
});
app.use(express.static(publicDir, { extensions: ['html'] }));

function publicGuest(guest) {
  return {
    id: guest.id,
    guestId: guest.guest_id,
    fullName: guest.full_name,
    phone: guest.phone,
    invitationNumber: guest.invitation_number,
    token: guest.token,
    status: guest.status,
    checkedInAt: guest.checked_in_at
  };
}

async function dashboardPayload() {
  const db = await getDb();
  const stats = await db.getAsync(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'checked_in' THEN 1 ELSE 0 END) AS checkedIn
    FROM guests
  `);
  const guests = await db.allAsync('SELECT * FROM guests ORDER BY guest_id ASC');
  const recent = await db.allAsync(
    `SELECT * FROM guests
     WHERE status = 'checked_in'
     ORDER BY checked_in_at DESC
     LIMIT 8`
  );
  return {
    event: await db.getAsync('SELECT * FROM events WHERE id = 1'),
    stats: {
      total: stats.total || 0,
      checkedIn: stats.checkedIn || 0,
      remaining: (stats.total || 0) - (stats.checkedIn || 0),
      attendancePercent: stats.total ? Math.round((stats.checkedIn / stats.total) * 100) : 0
    },
    guests: guests.map(publicGuest),
    recent: recent.map(publicGuest)
  };
}

app.get('/health', (req, res) => res.json({ ok: true }));

app.post('/api/admin/login', login);

app.post('/api/admin/logout', (req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

app.get('/api/admin/session', (req, res) => {
  res.json({ loggedIn: isLoggedIn(req), eventName });
});

app.get('/api/admin/dashboard', requireAdmin, async (req, res, next) => {
  try {
    res.json(await dashboardPayload());
  } catch (error) {
    next(error);
  }
});

app.post('/api/admin/event', requireAdmin, async (req, res, next) => {
  try {
    const db = await getDb();
    const { name, date = '', venue = '' } = req.body;
    await db.runAsync('UPDATE events SET name = ?, date = ?, venue = ? WHERE id = 1', name, date, venue);
    res.json({ ok: true, event: await db.getAsync('SELECT * FROM events WHERE id = 1') });
  } catch (error) {
    next(error);
  }
});

app.post('/api/admin/guests', requireAdmin, async (req, res, next) => {
  try {
    const fullName = String(req.body.fullName || '').trim();
    if (!fullName) return res.status(400).json({ error: 'Full name is required' });
    const guest = await addGuest({
      fullName,
      phone: req.body.phone,
      invitationNumber: req.body.invitationNumber
    });
    res.status(201).json(publicGuest(guest));
  } catch (error) {
    next(error);
  }
});

app.put('/api/admin/guests/:id', requireAdmin, async (req, res, next) => {
  try {
    const db = await getDb();
    await db.runAsync(
      `UPDATE guests
       SET full_name = ?, phone = ?, invitation_number = ?, updated_at = datetime('now')
       WHERE id = ?`,
      req.body.fullName,
      req.body.phone || '',
      req.body.invitationNumber || '',
      req.params.id
    );
    const guest = await db.getAsync('SELECT * FROM guests WHERE id = ?', req.params.id);
    res.json(publicGuest(guest));
  } catch (error) {
    next(error);
  }
});

app.post('/api/admin/guests/:id/reset', requireAdmin, async (req, res, next) => {
  try {
    const db = await getDb();
    await db.runAsync(
      `UPDATE guests
       SET status = 'not_checked_in', checked_in_at = NULL, updated_at = datetime('now')
       WHERE id = ?`,
      req.params.id
    );
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/admin/guests/:id', requireAdmin, async (req, res, next) => {
  try {
    const db = await getDb();
    await db.runAsync('DELETE FROM guests WHERE id = ?', req.params.id);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

function normalizeImportRow(row) {
  const get = (...keys) => {
    for (const key of keys) {
      const match = Object.keys(row).find((k) => k.trim().toLowerCase() === key);
      if (match && row[match]) return String(row[match]).trim();
    }
    return '';
  };
  return {
    fullName: get('full name', 'name', 'guest name'),
    phone: get('phone', 'phone number', 'mobile'),
    invitationNumber: get('invitation number', 'invitation', 'invite no')
  };
}

app.post('/api/admin/import', requireAdmin, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Upload a CSV or XLSX file' });
    let rows = [];
    if (req.file.originalname.toLowerCase().endsWith('.xlsx')) {
      const workbook = XLSX.read(req.file.buffer);
      rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
    } else {
      const csv = req.file.buffer.toString('utf8');
      rows = await new Promise((resolve, reject) => {
        const output = [];
        parseString(csv, { headers: true, ignoreEmpty: true })
          .on('error', reject)
          .on('data', (row) => output.push(row))
          .on('end', () => resolve(output));
      });
    }
    const created = [];
    for (const row of rows.map(normalizeImportRow).filter((row) => row.fullName)) {
      created.push(await addGuest(row));
    }
    res.json({ ok: true, imported: created.length });
  } catch (error) {
    next(error);
  }
});

app.get('/api/admin/export.xlsx', requireAdmin, async (req, res, next) => {
  try {
    const db = await getDb();
    const rows = await db.allAsync('SELECT guest_id, full_name, phone, invitation_number, status, checked_in_at FROM guests ORDER BY guest_id');
    const sheet = XLSX.utils.json_to_sheet(rows.map((row) => ({
      'Guest ID': row.guest_id,
      'Full Name': row.full_name,
      'Phone Number': row.phone,
      'Invitation Number': row.invitation_number,
      Status: row.status === 'checked_in' ? 'Checked In' : 'Not Checked In',
      'Time Checked In': row.checked_in_at || ''
    })));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Guests');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Disposition', 'attachment; filename="attendance.xlsx"');
    res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').send(buffer);
  } catch (error) {
    next(error);
  }
});

app.get('/api/admin/guests/:id/qr.png', requireAdmin, async (req, res, next) => {
  try {
    const db = await getDb();
    const guest = await db.getAsync('SELECT token FROM guests WHERE id = ?', req.params.id);
    if (!guest) return res.status(404).send('Not found');
    const png = await qrcode.toBuffer(guest.token, { width: 900, margin: 2, color: { dark: '#111111', light: '#ffffff' } });
    res.type('png').send(png);
  } catch (error) {
    next(error);
  }
});

async function invitationHtml(guest) {
  const qr = await qrcode.toDataURL(guest.token, { width: 360, margin: 2 });
  return `<!doctype html><html><head><meta charset="utf-8"><title>${guest.guest_id} Invitation</title>
  <style>body{margin:0;font-family:Arial,sans-serif;background:#111;color:#fff}.card{width:420px;margin:24px auto;padding:30px;border:1px solid #c9a227;background:#080808;text-align:center}.gold{color:#d6b25e}.name{font-size:30px;margin:18px 0}.qr{background:#fff;padding:12px;width:360px;margin:20px auto}.small{color:#ccc}</style></head>
  <body><section class="card"><p class="gold">PRIVATE BIRTHDAY CELEBRATION</p><h1>${eventName}</h1><div class="name">${guest.full_name}</div><p>Invitation ${guest.invitation_number || guest.guest_id}</p><div class="qr"><img src="${qr}" width="360" height="360"></div><p class="gold">${guest.guest_id}</p><p class="small">Present this code at the entrance. This invitation admits the named guest once.</p></section></body></html>`;
}

app.get('/api/admin/guests/:id/invitation.html', requireAdmin, async (req, res, next) => {
  try {
    const db = await getDb();
    const guest = await db.getAsync('SELECT * FROM guests WHERE id = ?', req.params.id);
    if (!guest) return res.status(404).send('Not found');
    res.type('html').send(await invitationHtml(guest));
  } catch (error) {
    next(error);
  }
});

app.get('/api/admin/invitations.zip', requireAdmin, async (req, res, next) => {
  try {
    const db = await getDb();
    const guests = await db.allAsync('SELECT * FROM guests ORDER BY guest_id');
    res.setHeader('Content-Disposition', 'attachment; filename="invitations.zip"');
    res.type('zip');
    const zip = archiver('zip');
    zip.on('error', next);
    zip.pipe(res);
    for (const guest of guests) {
      zip.append(await invitationHtml(guest), { name: `${guest.guest_id}-${guest.full_name.replace(/[^a-z0-9]+/gi, '-')}.html` });
      zip.append(await qrcode.toBuffer(guest.token, { width: 900, margin: 2 }), { name: `qr/${guest.guest_id}.png` });
    }
    zip.finalize();
  } catch (error) {
    next(error);
  }
});

app.post('/api/check-in', async (req, res, next) => {
  try {
    const token = String(req.body.token || '').trim();
    if (!token) return res.status(400).json({ outcome: 'invalid' });
    res.json(await checkInByToken(token));
  } catch (error) {
    next(error);
  }
});

app.get('/admin', (req, res) => res.sendFile(path.join(publicDir, 'admin.html')));
app.get('/scan', (req, res) => res.sendFile(path.join(publicDir, 'scan.html')));
app.get('/', (req, res) => res.redirect('/admin'));

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ error: 'Server error' });
});

getDb().then(() => {
  app.listen(port, '0.0.0.0', () => {
    console.log(`QR check-in app running at http://localhost:${port}`);
    console.log(`On this device's local network: http://<phone-local-ip>:${port}`);
  });
});
