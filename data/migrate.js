const path = require('path');
const fs = require('fs');
const db = require('./db');

const DATA_DIR = __dirname;

const FILES = {
  users: 'users.json', members: 'members.json', projects: 'projects.json',
  gallery: 'gallery.json', contacts: 'contacts.json', settings: 'settings.json',
  blogs: 'blogs.json', events: 'events.json', volunteers: 'volunteers.json',
  testimonials: 'testimonials.json', notices: 'notices.json', news: 'news.json',
  publications: 'publications.json', donors: 'donors.json',
  video_gallery: 'video_gallery.json', member_registrations: 'member-registrations.json',
  sliders: 'sliders.json', analytics: 'analytics.json'
};

const TABLE_MAP = {
  video_gallery: 'video_gallery',
  member_registrations: 'member_registrations'
};

async function migrate() {
  await db.initDB();
  console.log('Starting migration from JSON to MySQL...');

  for (const [table, filename] of Object.entries(FILES)) {
    const filePath = path.join(DATA_DIR, filename);
    if (!fs.existsSync(filePath)) { console.log(`  SKIP: ${filename} not found`); continue; }

    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      const data = JSON.parse(raw);

      if (table === 'settings') {
        await db.query('INSERT INTO settings (id, data) VALUES (1, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)', [raw]);
        console.log(`  OK: settings imported`);
        continue;
      }
      if (table === 'analytics') {
        await db.query('INSERT INTO analytics (id, data) VALUES (1, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)', [raw]);
        console.log(`  OK: analytics imported`);
        continue;
      }

      if (!Array.isArray(data) || !data.length) { console.log(`  EMPTY: ${filename}`); continue; }

      const tbl = TABLE_MAP[table] || table;
      let count = 0;
      for (const row of data) {
        const { id, ...rest } = row;
        try { await db.insert(tbl, rest); count++; } catch (e) { console.log(`  ERROR row ${id}: ${e.message}`); }
      }
      console.log(`  OK: ${filename} → ${count}/${data.length} rows imported`);
    } catch (e) {
      console.log(`  FAIL: ${filename} — ${e.message}`);
    }
  }
  console.log('Migration complete!');
  process.exit(0);
}

migrate().catch(e => { console.error('Migration failed:', e); process.exit(1); });
