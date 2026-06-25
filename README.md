# Birthday QR Code Event Check-in

A lightweight mobile-friendly PWA for private event entry control. Guests receive invitation cards with unique QR codes. Security staff scan the codes at `/scan`, and the server guarantees each token can only be checked in once.

## Features

- Admin password login
- Create/update event details
- Add, edit, delete, reset, import, and export guests
- Secure random QR token per guest, not guessable guest IDs
- Atomic server-side duplicate prevention with SQLite
- Live dashboard with totals, attendance percentage, recent check-ins, and 20-second polling
- Mobile scanner page using `html5-qrcode`
- QR PNG download, single invitation HTML, and ZIP download for all invitations
- PWA manifest and service worker for add-to-home-screen and static asset caching

## Project Structure

```text
.
├── database/schema.sql
├── public/
│   ├── admin.html
│   ├── admin.js
│   ├── scan.html
│   ├── scan.js
│   ├── styles.css
│   ├── sw.js
│   ├── manifest.webmanifest
│   └── icons/icon.svg
├── scripts/
│   ├── seed-sample.js
│   └── generate-sample-assets.js
├── src/
│   ├── auth.js
│   ├── config.js
│   ├── db.js
│   └── server.js
├── sample-guests.csv
├── .env.example
└── package.json
```

## Database Schema

The SQLite schema is in `database/schema.sql`.

Important fields:

- `guest_id`: human-readable ID like `BD001`
- `token`: secure random QR payload
- `status`: `not_checked_in` or `checked_in`
- `checked_in_at`: first successful scan timestamp

Duplicate prevention is handled by this atomic update:

```sql
UPDATE guests
SET status = 'checked_in', checked_in_at = ?
WHERE token = ? AND status = 'not_checked_in';
```

If two phones scan the same QR code at nearly the same time, only the first update changes one row. The second request sees the existing `checked_in` state and receives `Already Checked In`.

## Installation

1. Install Node.js 18 or newer.
2. Copy `.env.example` to `.env`.
3. Change `ADMIN_PASSWORD` and `SESSION_SECRET`.
4. Install dependencies:

```bash
npm install
```

5. Seed sample guests:

```bash
npm run seed
```

6. Generate sample QR codes and invitation HTML files:

```bash
npm run generate:assets
```

7. Start the app:

```bash
npm start
```

Open:

- Admin: `http://localhost:3000/admin`
- Scanner: `http://localhost:3000/scan`

Camera access works on `localhost` during development. On phones, the site must be hosted with HTTPS.

## Admin Operation

1. Visit `/admin`.
2. Log in with the password from `.env`.
3. Add guests manually or import `sample-guests.csv`, CSV, or XLSX.
4. Download QR images individually, invitation HTML individually, or all invitations as a ZIP.
5. Use Export Excel to download the attendance sheet.
6. Reset a guest only when an authorized correction is needed.

## Scanner Operation

Security personnel open:

```text
https://your-domain.com/scan
```

The scanner starts automatically after camera permission is granted.

Scan outcomes:

- Green: check-in successful
- Red: already checked in or invalid invitation
- After 2 seconds, the scanner is ready again

Both security phones can scan simultaneously because validation happens on the server and database.

## PWA and Mobile Compatibility

The app includes:

- `manifest.webmanifest`
- `sw.js` static asset cache
- Portrait-friendly responsive scanner UI
- Safari iPhone and Chrome Android browser camera support through `html5-qrcode`

For best mobile results:

- Use HTTPS in production.
- Ask staff to open `/scan` once before guests arrive.
- Use each phone browser's Add to Home Screen option.
- Keep internet connection active for live validation.

Offline caching only covers the app shell. Check-in validation always requires the server.

## Deployment Guide

### Render

Render is the easiest option for this SQLite version.

1. Push the project to GitHub.
2. Create a Render Web Service.
3. Set build command:

```bash
npm install
```

4. Set start command:

```bash
npm start
```

5. Add environment variables:

```text
ADMIN_PASSWORD=your-secure-password
SESSION_SECRET=your-long-random-secret
EVENT_NAME=Fola's Birthday Party
GUEST_ID_PREFIX=BD
```

6. Add a persistent disk mounted at `/opt/render/project/src/data` if you want SQLite data to survive redeploys.

### Vercel

Vercel serverless functions are not ideal for SQLite persistence. Use Vercel only if you switch the database to a hosted option such as Turso, Neon, Supabase, or Firebase Firestore.

### Firebase Hosting

Firebase Hosting alone cannot run this Express SQLite server. To use Firebase, deploy the frontend to Firebase Hosting and replace the backend/database with Firebase Functions plus Firestore.

## Production Checklist

- Change default admin password.
- Set a long random `SESSION_SECRET`.
- Host over HTTPS.
- Seed/import all guests before printing invitations.
- Generate invitations after finalizing the guest list.
- Test both scanner phones before the event.
- Export attendance after the event.

## Sample Assets

After running:

```bash
npm run seed
npm run generate:assets
```

you will have:

- QR PNG files in `generated/qr-codes/`
- Invitation HTML files in `generated/invitations/`

The admin can also generate/download these directly from the dashboard.
