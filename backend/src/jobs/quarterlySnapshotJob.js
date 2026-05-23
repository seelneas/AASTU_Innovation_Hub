'use strict';

const cron = require('node-cron');
const db = require('../config/db');
const logger = require('../utils/logger');
const { createNotificationInternal } = require('../controllers/notificationController');

/**
 * Derive the quarter that just finished based on the current date.
 *
 *   Jan 1  → Q4 of previous year  (Oct–Dec)
 *   Apr 1  → Q1 of current year   (Jan–Mar)
 *   Jul 1  → Q2 of current year   (Apr–Jun)
 *   Oct 1  → Q3 of current year   (Jul–Sep)
 */
const getCompletedQuarter = () => {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  if (month === 1)  return { quarter: 'Q4', year: year - 1 };
  if (month === 4)  return { quarter: 'Q1', year };
  if (month === 7)  return { quarter: 'Q2', year };
  if (month === 10) return { quarter: 'Q3', year };

  throw new Error(`Unexpected cron fire month: ${month}`);
};

/**
 * Return the [start, end) timestamps for a given quarter/year.
 * end is exclusive (first day of the following quarter).
 */
const getQuarterDateRange = (quarter, year) => {
  const ranges = {
    Q1: { start: `${year}-01-01`, end: `${year}-04-01` },
    Q2: { start: `${year}-04-01`, end: `${year}-07-01` },
    Q3: { start: `${year}-07-01`, end: `${year}-10-01` },
    Q4: { start: `${year}-10-01`, end: `${year + 1}-01-01` },
  };
  return ranges[quarter];
};

/**
 * Build and persist the snapshot for a given quarter/year.
 *
 * Metrics:
 *   startups_entered  — startups created (created_at) during the quarter
 *   graduated         — startups that reached pipeline_stage = 7 (updated_at proxy)
 *   profit_share_etb  — SUM(university_share) from profit_reports for the quarter
 *   success_rate      — % of ALL programme startups that have reached stage ≥ 3
 *                       (Competition or beyond) at snapshot time; reflects overall
 *                       programme health and rises naturally as cohorts advance
 *
 * The INSERT uses ON CONFLICT DO UPDATE so re-running (e.g. data correction) is safe.
 */
const processQuarterlySnapshot = async (quarter, year) => {
  const { start, end } = getQuarterDateRange(quarter, year);

  const [enteredRes, graduatedRes, profitRes, successRes] = await Promise.all([
    // Startups that entered the programme this quarter
    db.query(
      `SELECT COUNT(*) AS cnt FROM startups
       WHERE created_at >= $1 AND created_at < $2`,
      [start, end]
    ),

    // Startups that graduated this quarter — use graduated_at when available,
    // fall back to updated_at for rows that predate the graduated_at column
    db.query(
      `SELECT COUNT(*) AS cnt FROM startups
       WHERE pipeline_status = 'graduated'
         AND COALESCE(graduated_at, updated_at) >= $1
         AND COALESCE(graduated_at, updated_at) < $2`,
      [start, end]
    ),

    // University profit share from verified reports filed for this quarter
    db.query(
      `SELECT COALESCE(SUM(university_share), 0) AS total
       FROM profit_reports
       WHERE quarter = $1 AND year = $2`,
      [quarter, year]
    ),

    // Overall programme success rate: % of all startups at Competition stage or beyond
    db.query(
      `SELECT ROUND(
         COUNT(*) FILTER (WHERE pipeline_stage >= 3) * 100.0 / NULLIF(COUNT(*), 0),
         2
       ) AS rate
       FROM startups`
    ),
  ]);

  const startupsEntered = parseInt(enteredRes.rows[0].cnt);
  const graduated       = parseInt(graduatedRes.rows[0].cnt);
  const profitShareEtb  = parseFloat(profitRes.rows[0].total);
  const successRate     = parseFloat(successRes.rows[0].rate || 0);

  const snapshotRow = await db.query(
    `INSERT INTO quarterly_program_snapshots
       (quarter, year, startups_entered, graduated, profit_share_etb, success_rate)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (quarter, year) DO UPDATE SET
       startups_entered = EXCLUDED.startups_entered,
       graduated        = EXCLUDED.graduated,
       profit_share_etb = EXCLUDED.profit_share_etb,
       success_rate     = EXCLUDED.success_rate
     RETURNING *`,
    [quarter, year, startupsEntered, graduated, profitShareEtb, successRate]
  );

  logger.info(
    `[QuarterlySnapshot] ${quarter} ${year} saved — ` +
    `entered: ${startupsEntered}, graduated: ${graduated}, ` +
    `profit share: ${profitShareEtb.toLocaleString()} ETB, success rate: ${successRate}%`
  );

  // Notify PRES and VP users
  const recipients = await db.query(
    `SELECT id, role FROM users WHERE role IN ('PRES', 'VP') AND is_active = TRUE`
  );
  const dashLinks = {
    PRES: '/dashboard/president?tab=performance',
    VP:   '/dashboard/vp?tab=performance',
  };

  await Promise.all(
    recipients.rows.map(u =>
      createNotificationInternal(
        u.id, 'info',
        `${quarter} ${year} Program Snapshot Generated`,
        `The ${quarter} ${year} quarterly program snapshot is ready: ` +
        `${startupsEntered} startup(s) entered, ${graduated} graduated, ` +
        `${profitShareEtb.toLocaleString()} ETB profit share, ${successRate}% success rate.`,
        dashLinks[u.role] || '/dashboard'
      )
    )
  );

  return snapshotRow.rows[0];
};

/**
 * Register the quarterly cron job.
 * Fires at 06:00 on the 1st of January, April, July, and October —
 * the first day after each quarter ends.
 * Call once from server.js after the server starts listening.
 */
const startQuarterlySnapshotJob = () => {
  cron.schedule('0 6 1 1,4,7,10 *', async () => {
    logger.info('[QuarterlySnapshot] Quarterly snapshot job triggered');
    try {
      const { quarter, year } = getCompletedQuarter();
      await processQuarterlySnapshot(quarter, year);
    } catch (err) {
      logger.error(`[QuarterlySnapshot] Unhandled error in cron runner: ${err.message}`);
    }
  });

  logger.info('[QuarterlySnapshot] Cron job registered — runs on 1st of Jan, Apr, Jul, Oct at 06:00');
};

module.exports = { startQuarterlySnapshotJob, processQuarterlySnapshot };
