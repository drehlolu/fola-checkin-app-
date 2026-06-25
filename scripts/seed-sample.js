require('dotenv/config');

const fs = require('fs');
const path = require('path');
const { parseString } = require('@fast-csv/parse');
const { addGuest, getDb } = require('../src/db');
const { rootDir } = require('../src/config');

async function parseCsv(filePath) {
  const csv = fs.readFileSync(filePath, 'utf8');
  return new Promise((resolve, reject) => {
    const rows = [];
    parseString(csv, { headers: true, ignoreEmpty: true })
      .on('error', reject)
      .on('data', (row) => rows.push(row))
      .on('end', () => resolve(rows));
  });
}

async function main() {
  await getDb();
  const rows = await parseCsv(path.join(rootDir, 'sample-guests.csv'));
  let created = 0;
  for (const row of rows) {
    const fullName = row['Full Name'];
    if (!fullName) continue;
    await addGuest({
      fullName,
      phone: row['Phone Number'],
      invitationNumber: row['Invitation Number']
    });
    created += 1;
  }
  console.log(`Seeded ${created} sample guests.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
