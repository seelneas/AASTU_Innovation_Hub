/**
 * Database Migration Runner
 * 
 * Runs all SQL migration files in order from the migrations/ directory.
 * Tracks which migrations have already been applied to avoid re-running.
 * 
 * Usage:
 *   node src/scripts/run_migrations.js          # Run all pending migrations
 *   node src/scripts/run_migrations.js --fresh   # Drop all tables and re-run everything
 */

const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const MIGRATIONS_DIR = path.join(__dirname, '../migrations');

async function run() {
  const isFresh = process.argv.includes('--fresh');

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('✅ Connected to database\n');

    // Create migrations tracking table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS _migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) UNIQUE NOT NULL,
        applied_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // If --fresh flag, drop everything and start over
    if (isFresh) {
      console.log('⚠️  --fresh flag detected. Dropping all tables...\n');
      
      // Get all table names (excluding system tables)
      const tablesResult = await client.query(`
        SELECT tablename FROM pg_tables 
        WHERE schemaname = 'public'
      `);
      
      if (tablesResult.rows.length > 0) {
        const tableNames = tablesResult.rows.map(r => `"${r.tablename}"`).join(', ');
        await client.query(`DROP TABLE IF EXISTS ${tableNames} CASCADE`);
        console.log(`   Dropped ${tablesResult.rows.length} tables.\n`);
      }

      // Re-create migrations tracking table
      await client.query(`
        CREATE TABLE IF NOT EXISTS _migrations (
          id SERIAL PRIMARY KEY,
          filename VARCHAR(255) UNIQUE NOT NULL,
          applied_at TIMESTAMP DEFAULT NOW()
        );
      `);
    }

    // Get already-applied migrations
    const appliedResult = await client.query('SELECT filename FROM _migrations ORDER BY filename');
    const appliedSet = new Set(appliedResult.rows.map(r => r.filename));

    // Read all .sql files from migrations directory, sorted by name
    const files = fs.readdirSync(MIGRATIONS_DIR)
      .filter(f => f.endsWith('.sql'))
      .sort();

    if (files.length === 0) {
      console.log('No migration files found in', MIGRATIONS_DIR);
      return;
    }

    let applied = 0;
    let skipped = 0;

    for (const file of files) {
      if (appliedSet.has(file)) {
        skipped++;
        continue;
      }

      const filePath = path.join(MIGRATIONS_DIR, file);
      const sql = fs.readFileSync(filePath, 'utf-8');

      console.log(`▶ Running: ${file}`);
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO _migrations (filename) VALUES ($1)', [file]);
        await client.query('COMMIT');
        console.log(`  ✅ Success\n`);
        applied++;
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`  ❌ FAILED: ${err.message}\n`);
        console.error('   Migration stopped. Fix the error and re-run.\n');
        process.exit(1);
      }
    }

    console.log('─'.repeat(50));
    console.log(`\n📊 Summary: ${applied} applied, ${skipped} skipped (already applied), ${files.length} total\n`);

    if (applied > 0) {
      console.log('💡 Tip: Run "node src/scripts/seed_test_users.js" to create test accounts.\n');
    }

  } catch (err) {
    console.error('❌ Database connection error:', err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

run();
