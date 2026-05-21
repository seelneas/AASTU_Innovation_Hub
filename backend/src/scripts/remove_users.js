/**
 * Remove specific users and their related records by email.
 * Usage: node src/scripts/remove_users.js [email ...]
 */
const { Client } = require('pg');
require('dotenv').config();

const DEFAULT_EMAILS = [
  'selamawit.elias@aastustudent.edu.et',
  'samuel.kendie@aastustudent.edu.et',
];

async function deleteUserData(client, userId) {
  const startupIds = (
    await client.query('SELECT id FROM startups WHERE user_id = $1', [userId])
  ).rows.map((r) => r.id);

  if (startupIds.length) {
    await client.query(
      `DELETE FROM profit_reports WHERE startup_id = ANY($1::uuid[])`,
      [startupIds]
    );
    await client.query(
      `DELETE FROM budget_requests WHERE startup_id = ANY($1::uuid[])`,
      [startupIds]
    );
    await client.query(
      `DELETE FROM competition_participants WHERE startup_id = ANY($1::uuid[])`,
      [startupIds]
    );
    await client.query(`DELETE FROM startups WHERE user_id = $1`, [userId]);
  }

  await client.query('DELETE FROM application_ai_audits WHERE mentor_id = $1', [userId]).catch(() => {});
  await client.query(
    'DELETE FROM innovation_applications WHERE user_id = $1',
    [userId]
  );
  await client.query('DELETE FROM notifications WHERE user_id = $1', [userId]);
  await client.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [userId]).catch(() => {});
  await client.query('DELETE FROM email_verification_tokens WHERE user_id = $1', [userId]).catch(() => {});
  await client.query('DELETE FROM refresh_tokens WHERE user_id = $1', [userId]).catch(() => {});
  await client.query('DELETE FROM advisor_profiles WHERE user_id = $1', [userId]).catch(() => {});
  await client.query('DELETE FROM investor_companies WHERE user_id = $1', [userId]).catch(() => {});
  await client.query('DELETE FROM users WHERE id = $1', [userId]);
}

async function main() {
  const emails = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_EMAILS;
  const client = new Client({ connectionString: process.env.DATABASE_URL });

  try {
    await client.connect();
    for (const email of emails) {
      const { rows } = await client.query('SELECT id, full_name FROM users WHERE email = $1', [
        email.toLowerCase(),
      ]);
      if (!rows.length) {
        console.log(`Not found (skipped): ${email}`);
        continue;
      }
      const { id, full_name } = rows[0];
      await deleteUserData(client, id);
      console.log(`Removed: ${email} (${full_name})`);
    }
    console.log('Done.');
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();
