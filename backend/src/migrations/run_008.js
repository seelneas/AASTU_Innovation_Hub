const fs = require('fs');
const path = require('path');
const db = require('../config/db');

async function runMigration() {
  try {
    const filePath = path.join(__dirname, '008_competitions_and_budgets.sql');
    const sql = fs.readFileSync(filePath, 'utf8');
    console.log('Running Phase 3 migration...');
    await db.query(sql);
    console.log('Migration completed successfully.');
  } catch (err) {
    console.error('Migration failed:', err);
  } finally {
    process.exit(0);
  }
}

runMigration();
