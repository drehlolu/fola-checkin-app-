require('dotenv/config');

const fs = require('fs');
const path = require('path');
const qrcode = require('qrcode');
const { getDb } = require('../src/db');
const { rootDir, eventName } = require('../src/config');

function safeName(value) {
  return value.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
}

async function main() {
  const db = await getDb();
  const guests = await db.allAsync('SELECT * FROM guests ORDER BY guest_id');
  const qrDir = path.join(rootDir, 'generated', 'qr-codes');
  const inviteDir = path.join(rootDir, 'generated', 'invitations');
  fs.mkdirSync(qrDir, { recursive: true });
  fs.mkdirSync(inviteDir, { recursive: true });

  for (const guest of guests) {
    const qrPath = path.join(qrDir, `${guest.guest_id}.png`);
    await qrcode.toFile(qrPath, guest.token, {
      width: 900,
      margin: 2,
      color: { dark: '#111111', light: '#ffffff' }
    });
    const qrData = await qrcode.toDataURL(guest.token, { width: 360, margin: 2 });
    const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <title>${guest.guest_id} Invitation</title>
    <style>
      body { margin: 0; font-family: Arial, sans-serif; background: #111; color: #fff; }
      .card { width: 420px; margin: 24px auto; padding: 30px; border: 1px solid #c9a227; background: #080808; text-align: center; }
      .gold { color: #d6b25e; }
      .name { font-size: 30px; margin: 18px 0; }
      .qr { background: #fff; padding: 12px; width: 360px; margin: 20px auto; }
      .small { color: #ccc; }
    </style>
  </head>
  <body>
    <section class="card">
      <p class="gold">PRIVATE BIRTHDAY CELEBRATION</p>
      <h1>${eventName}</h1>
      <div class="name">${guest.full_name}</div>
      <p>Invitation ${guest.invitation_number || guest.guest_id}</p>
      <div class="qr"><img src="${qrData}" width="360" height="360"></div>
      <p class="gold">${guest.guest_id}</p>
      <p class="small">Present this code at the entrance. This invitation admits the named guest once.</p>
    </section>
  </body>
</html>`;
    fs.writeFileSync(path.join(inviteDir, `${guest.guest_id}-${safeName(guest.full_name)}.html`), html);
  }

  console.log(`Generated ${guests.length} QR codes and invitations in generated/.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
