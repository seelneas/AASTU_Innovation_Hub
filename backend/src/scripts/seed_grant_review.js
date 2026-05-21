/**
 * seed_grant_review.js
 * Seeds incubating startups with grant requests in pending_uil and pending_vp
 * so you can test the GrantReviewModal feature.
 *
 * Safe to re-run — deletes and re-inserts by name.
 * Run: node src/scripts/seed_grant_review.js
 */

const { Client } = require('pg');
const bcrypt = require('bcrypt');
require('dotenv').config();

async function seed() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  console.log('Connected to database\n');

  try {
    await client.query('BEGIN');

    // ── 1. Ensure seed innovator users exist ────────────────────────────────
    const passwordHash = await bcrypt.hash('Password123', 10);

    const innovators = [
      { email: 'innovator_grant1@aastu.edu.et', name: 'Kebede Alemu',    dept: 'Software Engineering',    college: 'ELEC' },
      { email: 'innovator_grant2@aastu.edu.et', name: 'Marta Woldemichael', dept: 'Chemical Engineering', college: 'Chemical & Bio' },
      { email: 'innovator_grant3@aastu.edu.et', name: 'Tewodros Bekele', dept: 'Electrical Engineering',  college: 'ELEC' },
      { email: 'innovator_grant4@aastu.edu.et', name: 'Blen Tekeste',    dept: 'Mechanical Engineering',  college: 'Mechanical & Industrial' },
    ];

    const userIds = {};
    for (const u of innovators) {
      const r = await client.query(
        `INSERT INTO users (email, full_name, password_hash, role, department, college, is_verified, is_active)
         VALUES ($1, $2, $3, 'STU', $4, $5, true, true)
         ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id`,
        [u.email, u.name, passwordHash, u.dept, u.college]
      );
      userIds[u.email] = r.rows[0].id;
      console.log(`User: ${u.name} (${u.email})`);
    }

    const uilId = (await client.query(`SELECT id FROM users WHERE email = 'uil@aastu.edu.et'`)).rows[0]?.id;
    const vpId  = (await client.query(`SELECT id FROM users WHERE email = 'vp@aastu.edu.et'`)).rows[0]?.id;
    const advisorId = (await client.query(`SELECT id FROM users WHERE email = 'advisor@aastu.edu.et'`)).rows[0]?.id;

    if (!uilId || !vpId) {
      throw new Error('VP or UIL users not found. Run seed_test_users.js first.');
    }

    // ── 2. Clean up previous seed startups ─────────────────────────────────
    const seedNames = ['PayLink Ethiopia', 'BioFuel from Teff', 'SmartGrid AASTU', 'ColdChain Tracker'];
    await client.query(`DELETE FROM startups WHERE name = ANY($1)`, [seedNames]);
    console.log('\nCleaned up previous seed startups');

    // ── 3. Create incubating startups ───────────────────────────────────────
    const startups = [
      {
        user_id: userIds['innovator_grant1@aastu.edu.et'],
        name: 'PayLink Ethiopia',
        founder_name: 'Kebede Alemu',
        department: 'Software Engineering',
        email: 'innovator_grant1@aastu.edu.et',
        pipeline_stage: 4,
        pipeline_status: 'incubating',
        is_competition_winner: true,
        advisor_id: advisorId || null,
        budget_requested: 75000,
        budget_approved: 50000,
        grant_total: 500000,
        grant_used: 50000,
        notes: 'Mobile payment gateway for underbanked communities. Advisor assigned, incubation milestone 2 complete.',
      },
      {
        user_id: userIds['innovator_grant2@aastu.edu.et'],
        name: 'BioFuel from Teff',
        founder_name: 'Marta Woldemichael',
        department: 'Chemical Engineering',
        email: 'innovator_grant2@aastu.edu.et',
        pipeline_stage: 4,
        pipeline_status: 'incubating',
        is_competition_winner: false,
        advisor_id: null,
        budget_requested: 130000,
        budget_approved: null,
        grant_total: 500000,
        grant_used: 0,
        notes: 'Converting teff husk into bioethanol. Lab pilot successful. Scaling up.',
      },
      {
        user_id: userIds['innovator_grant3@aastu.edu.et'],
        name: 'SmartGrid AASTU',
        founder_name: 'Tewodros Bekele',
        department: 'Electrical Engineering',
        email: 'innovator_grant3@aastu.edu.et',
        pipeline_stage: 4,
        pipeline_status: 'incubating',
        is_competition_winner: true,
        advisor_id: advisorId || null,
        budget_requested: 220000,
        budget_approved: null,
        grant_total: 500000,
        grant_used: 80000,
        notes: 'IoT-based smart energy distribution for campus and industrial zones.',
      },
      {
        user_id: userIds['innovator_grant4@aastu.edu.et'],
        name: 'ColdChain Tracker',
        founder_name: 'Blen Tekeste',
        department: 'Mechanical Engineering',
        email: 'innovator_grant4@aastu.edu.et',
        pipeline_stage: 4,
        pipeline_status: 'incubating',
        is_competition_winner: false,
        advisor_id: null,
        budget_requested: 95000,
        budget_approved: null,
        grant_total: 500000,
        grant_used: 20000,
        notes: 'Low-cost cold chain monitoring for agricultural produce. Partnership with FreshMart.',
      },
    ];

    const startupIds = {};
    for (const s of startups) {
      const r = await client.query(
        `INSERT INTO startups (
           user_id, name, founder_name, department, email,
           pipeline_stage, pipeline_status, is_competition_winner,
           advisor_id, budget_requested, budget_approved,
           grant_total, grant_used, notes
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         RETURNING id`,
        [
          s.user_id, s.name, s.founder_name, s.department, s.email,
          s.pipeline_stage, s.pipeline_status, s.is_competition_winner,
          s.advisor_id, s.budget_requested, s.budget_approved,
          s.grant_total, s.grant_used, s.notes,
        ]
      );
      startupIds[s.name] = r.rows[0].id;
      console.log(`Startup: ${s.name} (stage ${s.pipeline_stage} — ${s.pipeline_status})`);
    }

    // ── 4. Seed grant requests ───────────────────────────────────────────────
    console.log('\nSeeding grant requests...');

    // PayLink Ethiopia — previously had an approved grant, now has a new pending_uil request
    await client.query(
      `INSERT INTO grant_requests (startup_id, requested_by, amount, purpose, budget_breakdown,
         status, approver_id, approver_notes, approved_at, coordinator_forwarded_at, created_at)
       VALUES ($1, $2, 50000.00,
         'Phase 1 infrastructure: servers, domain, API integrations',
         '{"Servers & Hosting": "20,000 ETB", "Domain & SSL": "2,000 ETB", "API Licenses": "18,000 ETB", "Contingency": "10,000 ETB"}'::jsonb,
         'awaiting_evidence', $3,
         'Approved. Strong business case and clear milestone alignment.',
         NOW() - INTERVAL '60 days', NOW() - INTERVAL '70 days', NOW() - INTERVAL '75 days')`,
      [startupIds['PayLink Ethiopia'], userIds['innovator_grant1@aastu.edu.et'], uilId]
    );

    await client.query(
      `INSERT INTO grant_requests (startup_id, requested_by, amount, purpose, budget_breakdown,
         status, coordinator_forwarded_at, created_at)
       VALUES ($1, $2, 75000.00,
         'Phase 2 scaling: additional servers and mobile SDK development',
         '{"Cloud Infrastructure": "35,000 ETB", "Mobile SDK Dev": "25,000 ETB", "QA & Testing": "10,000 ETB", "Documentation": "5,000 ETB"}'::jsonb,
         'pending_uil', NOW() - INTERVAL '3 days', NOW() - INTERVAL '5 days')`,
      [startupIds['PayLink Ethiopia'], userIds['innovator_grant1@aastu.edu.et']]
    );
    console.log('  PayLink Ethiopia: 1 approved history + 1 pending_uil (75k)');

    // BioFuel from Teff — large amount, pending_vp
    await client.query(
      `INSERT INTO grant_requests (startup_id, requested_by, amount, purpose, budget_breakdown,
         status, coordinator_forwarded_at, created_at)
       VALUES ($1, $2, 130000.00,
         'Pilot-scale bioreactor procurement and installation',
         '{"Bioreactor Unit": "80,000 ETB", "Installation & Setup": "20,000 ETB", "Raw Materials (3 months)": "18,000 ETB", "Safety Equipment": "12,000 ETB"}'::jsonb,
         'pending_vp', NOW() - INTERVAL '2 days', NOW() - INTERVAL '4 days')`,
      [startupIds['BioFuel from Teff'], userIds['innovator_grant2@aastu.edu.et']]
    );
    console.log('  BioFuel from Teff: 1 pending_vp (130k)');

    // SmartGrid AASTU — has a previous approved, now a large pending_vp
    await client.query(
      `INSERT INTO grant_requests (startup_id, requested_by, amount, purpose, budget_breakdown,
         status, approver_id, approver_notes, approved_at, coordinator_forwarded_at, created_at)
       VALUES ($1, $2, 80000.00,
         'IoT sensor hardware procurement and lab setup',
         '{"Sensors (50 units)": "40,000 ETB", "Microcontrollers": "20,000 ETB", "Lab Equipment": "15,000 ETB", "Cables & Misc": "5,000 ETB"}'::jsonb,
         'evidence_approved', $3,
         'Approved. Detailed procurement plan reviewed and aligned with milestones.',
         NOW() - INTERVAL '45 days', NOW() - INTERVAL '55 days', NOW() - INTERVAL '60 days')`,
      [startupIds['SmartGrid AASTU'], userIds['innovator_grant3@aastu.edu.et'], vpId]
    );

    await client.query(
      `INSERT INTO grant_requests (startup_id, requested_by, amount, purpose,
         status, coordinator_forwarded_at, created_at)
       VALUES ($1, $2, 220000.00,
         'Full campus grid deployment: hardware, installation, and monitoring software license',
         'pending_vp', NOW() - INTERVAL '1 day', NOW() - INTERVAL '2 days')`,
      [startupIds['SmartGrid AASTU'], userIds['innovator_grant3@aastu.edu.et']]
    );
    console.log('  SmartGrid AASTU: 1 approved history + 1 pending_vp (220k)');

    // ColdChain Tracker — one rejected, one pending_uil
    await client.query(
      `INSERT INTO grant_requests (startup_id, requested_by, amount, purpose,
         status, approver_id, approver_notes, approved_at, coordinator_forwarded_at, created_at)
       VALUES ($1, $2, 20000.00,
         'Initial prototype materials and sensor kits',
         'approved', $3,
         'Approved for initial prototype phase.',
         NOW() - INTERVAL '90 days', NOW() - INTERVAL '100 days', NOW() - INTERVAL '105 days')`,
      [startupIds['ColdChain Tracker'], userIds['innovator_grant4@aastu.edu.et'], uilId]
    );

    await client.query(
      `INSERT INTO grant_requests (startup_id, requested_by, amount, purpose, budget_breakdown,
         status, approver_id, approver_notes, approved_at, coordinator_forwarded_at, created_at)
       VALUES ($1, $2, 60000.00,
         'Temperature sensor network for 5 pilot warehouses',
         '{"Sensors": "25,000 ETB", "Network Hardware": "20,000 ETB", "Installation": "10,000 ETB", "Training": "5,000 ETB"}'::jsonb,
         'rejected', $3,
         'Rejected. Scope too broad for current stage. Resubmit with smaller pilot scope.',
         NOW() - INTERVAL '30 days', NOW() - INTERVAL '35 days', NOW() - INTERVAL '38 days')`,
      [startupIds['ColdChain Tracker'], userIds['innovator_grant4@aastu.edu.et'], uilId]
    );

    await client.query(
      `INSERT INTO grant_requests (startup_id, requested_by, amount, purpose, budget_breakdown,
         status, coordinator_forwarded_at, created_at)
       VALUES ($1, $2, 95000.00,
         'Revised scope: 2-warehouse pilot with remote monitoring dashboard',
         '{"Sensors (20 units)": "40,000 ETB", "Network Hub": "15,000 ETB", "Dashboard Dev": "25,000 ETB", "Pilot Operations (3mo)": "15,000 ETB"}'::jsonb,
         'pending_uil', NOW() - INTERVAL '1 day', NOW() - INTERVAL '2 days')`,
      [startupIds['ColdChain Tracker'], userIds['innovator_grant4@aastu.edu.et']]
    );
    console.log('  ColdChain Tracker: 1 approved + 1 rejected history + 1 pending_uil (95k)');

    await client.query('COMMIT');

    console.log('\n✓ Seed complete!\n');
    console.log('Test logins (password: Password123):');
    console.log('  UIL:  uil@aastu.edu.et');
    console.log('  VP:   vp@aastu.edu.et\n');
    console.log('What you should see:');
    console.log('  UIL dashboard → Budgets tab: PayLink Ethiopia (75k) and ColdChain Tracker (95k) pending review');
    console.log('  VP  dashboard → Budgets tab: BioFuel from Teff (130k) and SmartGrid AASTU (220k) pending review');
    console.log('  Click any startup name to open the full detail modal');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed error:', err.message);
    throw err;
  } finally {
    await client.end();
  }
}

seed().catch(() => process.exit(1));
