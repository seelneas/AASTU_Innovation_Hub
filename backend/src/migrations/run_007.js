const fs = require('fs');
const path = require('path');
const db = require('../config/db');

async function runMigration() {
  try {
    const filePath = path.join(__dirname, '007_projects_and_evaluations.sql');
    const sql = fs.readFileSync(filePath, 'utf8');
    console.log('Running migration...');
    await db.query(sql);
    console.log('Migration completed successfully.');
  } catch (err) {
    console.error('Migration failed:', err);
  } finally {
    process.exit(0);
  }
}

runMigration();
