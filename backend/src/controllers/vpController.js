const db = require('../config/db');

const STAGE_LABELS = {
  0: 'Submit',
  1: 'Assess',
  2: 'Prototype',
  3: 'Compete',
  4: 'Incubate',
  5: 'Proposal',
  6: 'Business',
  7: 'Exit',
};

/**
 * GET /api/v1/vp/dashboard-stats
 * Executive overview: key metrics, pipeline distribution, quarterly profit trend.
 */
exports.getDashboardStats = async (req, res) => {
  try {
    const [startupRes, applicationsRes, pipelineRes, quarterlyRes] = await Promise.all([
      db.query(`
        SELECT
          COUNT(*) FILTER (WHERE pipeline_stage BETWEEN 2 AND 6)  AS active_startups,
          COUNT(*) FILTER (WHERE pipeline_status = 'graduated')    AS graduated_count,
          COALESCE(SUM(profit_share_total), 0)                     AS total_profit_share_etb,
          COUNT(*) FILTER (WHERE pipeline_stage = 4)               AS active_incubation_cohorts,
          COUNT(*) FILTER (WHERE pipeline_stage >= 6)              AS startups_generating_revenue
        FROM startups
      `),
      db.query(`
        SELECT
          COUNT(*) FILTER (WHERE status = 'submitted')    AS stage_submit,
          COUNT(*) FILTER (WHERE status = 'under_review') AS stage_assess
        FROM innovation_applications
      `),
      db.query(`
        SELECT pipeline_stage, COUNT(*) AS count
        FROM startups
        GROUP BY pipeline_stage
        ORDER BY pipeline_stage
      `),
      db.query(`
        SELECT quarter, year, profit_share_etb
        FROM quarterly_program_snapshots
        ORDER BY year ASC, quarter ASC
      `),
    ]);

    const grantRes = await db.query(`
      SELECT COALESCE(SUM(amount), 0) AS total_approved_grants
      FROM grant_requests
      WHERE status = 'approved'
    `);

    const s = startupRes.rows[0];
    const a = applicationsRes.rows[0];

    const pipelineDistribution = [
      { stage: 'Submit',  stage_num: 0, count: parseInt(a.stage_submit)  || 0 },
      { stage: 'Assess',  stage_num: 1, count: parseInt(a.stage_assess)  || 0 },
    ];
    for (const row of pipelineRes.rows) {
      const n = parseInt(row.pipeline_stage);
      pipelineDistribution.push({ stage: STAGE_LABELS[n] || `Stage ${n}`, stage_num: n, count: parseInt(row.count) });
    }

    const quarterlyProfitTrend = quarterlyRes.rows.map(r => ({
      quarter: `${r.quarter} ${r.year}`,
      amount:  parseFloat(r.profit_share_etb),
    }));

    res.json({
      success: true,
      data: {
        metrics: {
          active_startups:               parseInt(s.active_startups),
          graduated_count:               parseInt(s.graduated_count),
          total_profit_share_etb:        parseFloat(s.total_profit_share_etb),
          total_approved_grants_etb:     parseFloat(grantRes.rows[0].total_approved_grants),
          active_incubation_cohorts:     parseInt(s.active_incubation_cohorts),
          startups_generating_revenue:   parseInt(s.startups_generating_revenue),
        },
        pipeline_distribution: pipelineDistribution,
        quarterly_profit_trend: quarterlyProfitTrend,
      },
    });
  } catch (err) {
    console.error('VP dashboard stats error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch VP dashboard stats.' } });
  }
};

/**
 * GET /api/v1/vp/profit-reports
 * All profit reports across all startups.
 */
exports.getProfitReports = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT
        pr.id,
        s.name            AS startup_name,
        pr.quarter,
        pr.year,
        pr.revenue,
        pr.profit,
        pr.university_share,
        pr.submitted_at,
        pr.verified_at,
        u.full_name       AS submitted_by_name
      FROM profit_reports pr
      JOIN startups s ON s.id = pr.startup_id
      LEFT JOIN users u ON u.id = pr.submitted_by
      ORDER BY pr.year DESC, pr.quarter DESC, s.name ASC
    `);

    const rows = result.rows.map(r => ({
      id:              r.id,
      startup_name:    r.startup_name,
      quarter:         `${r.quarter} ${r.year}`,
      revenue:         parseFloat(r.revenue),
      profit:          parseFloat(r.profit),
      university_share: parseFloat(r.university_share),
      submitted_at:    r.submitted_at,
      verified_at:     r.verified_at,
      submitted_by:    r.submitted_by_name,
    }));

    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('VP profit reports error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch profit reports.' } });
  }
};
