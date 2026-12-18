const { db, DB_PATH, initDatabase } = require('./db');

db.exec('PRAGMA foreign_keys = OFF;');
const objects = db
  .prepare("SELECT name, type FROM sqlite_master WHERE type IN ('view', 'table') AND name NOT LIKE 'sqlite_%'")
  .all();
for (const obj of objects) {
  db.exec(`DROP ${obj.type.toUpperCase()} IF EXISTS "${obj.name}";`);
}
db.exec('PRAGMA foreign_keys = ON;');

initDatabase();
console.log('Database reset and re-seeded at:', DB_PATH);
