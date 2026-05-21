const db = require('../config/db');

const STAGE_LABELS = {
  0: 'Submit',
  1: 'Assess',
  2: 'Prototype',
  3: 'Compete',
  4: 'Incubate',
  5: 'Graduation',
};

/**
 * GET /api/v1/vp/dashboard-stats
 * Executive overview: key metrics, pipeline distribution, quarterly profit trend.
 */
exports.getDashboardStats = async (req, res) => {
  try {
    const [startupRes, applicationsRes, pipelineRes] = await Promise.all([
      db.query(`
        SELECT
          COUNT(*) FILTER (WHERE pipeline_stage BETWEEN 2 AND 5)  AS active_startups,
          COUNT(*) FILTER (WHERE pipeline_status = 'graduated')    AS graduated_count,
          COALESCE(SUM(profit_share_total), 0)                     AS total_profit_share_etb,
          COUNT(*) FILTER (WHERE pipeline_stage = 4)               AS active_incubation_cohorts,
          COUNT(*) FILTER (WHERE pipeline_stage = 5)               AS startups_graduated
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
    ]);

    const [grantRes, monthlyRes, grantStatusRes] = await Promise.all([
      db.query(`
        SELECT COALESCE(SUM(amount), 0) AS total_approved_grants
        FROM grant_requests
        WHERE status IN ('approved','awaiting_evidence','evidence_pending','evidence_approved')
      `),
      db.query(`
        SELECT
          TO_CHAR(DATE_TRUNC('month', created_at), 'Mon ''YY') AS month,
          TO_CHAR(DATE_TRUNC('month', created_at), 'YYYY-MM')  AS month_key,
          COUNT(*)::int                                                              AS requests,
          COALESCE(SUM(amount) FILTER (
            WHERE status IN ('approved','awaiting_evidence','evidence_pending','evidence_approved')
          ), 0)::float                                                               AS approved_etb
        FROM grant_requests
        WHERE created_at >= NOW() - INTERVAL '7 months'
        GROUP BY 1, 2
        ORDER BY 2
      `),
      db.query(`
        SELECT
          COUNT(*) FILTER (WHERE status = 'pending_vp')::int                                                        AS pending_vp,
          COUNT(*) FILTER (WHERE status = 'pending_uil')::int                                                       AS pending_uil,
          COUNT(*) FILTER (WHERE status IN ('approved','awaiting_evidence','evidence_pending','evidence_approved'))::int AS approved,
          COUNT(*) FILTER (WHERE status = 'rejected')::int                                                          AS rejected
        FROM grant_requests
      `),
    ]);

    const s = startupRes.rows[0];
    const a = applicationsRes.rows[0];
    const gs = grantStatusRes.rows[0];

    const pipelineDistribution = [
      { stage: 'Submit',  stage_num: 0, count: parseInt(a.stage_submit)  || 0 },
      { stage: 'Assess',  stage_num: 1, count: parseInt(a.stage_assess)  || 0 },
    ];
    for (const row of pipelineRes.rows) {
      const n = parseInt(row.pipeline_stage);
      pipelineDistribution.push({ stage: STAGE_LABELS[n] || `Stage ${n}`, stage_num: n, count: parseInt(row.count) });
    }

    res.json({
      success: true,
      data: {
        metrics: {
          active_startups:           parseInt(s.active_startups),
          graduated_count:           parseInt(s.graduated_count),
          total_profit_share_etb:    parseFloat(s.total_profit_share_etb),
          total_approved_grants_etb: parseFloat(grantRes.rows[0].total_approved_grants),
          active_incubation_cohorts: parseInt(s.active_incubation_cohorts),
          startups_graduated:        parseInt(s.startups_graduated),
        },
        pipeline_distribution: pipelineDistribution,
        monthly_grant_activity: monthlyRes.rows,
        grant_status_breakdown: {
          pending_vp:  gs.pending_vp  || 0,
          pending_uil: gs.pending_uil || 0,
          approved:    gs.approved    || 0,
          rejected:    gs.rejected    || 0,
        },
        quarterly_profit_trend: [],
      },
    });
  } catch (err) {
    console.error('VP dashboard stats error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch VP dashboard stats.' } });
  }
};

/**
 * GET /api/v1/vp/profit-reports
 * Removed: profit_reports table was dropped in migration 033.
 */
exports.getProfitReports = async (_req, res) => {
  res.json({ success: true, data: [] });
};
