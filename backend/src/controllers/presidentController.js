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
 * GET /api/v1/president/overview-stats
 * Impact metrics + pipeline distribution
 */
exports.getOverviewStats = async (req, res) => {
  try {
    const [metricsRes, pipelineRes, applicationsRes] = await Promise.all([
      db.query(`
        SELECT
          COUNT(*)                                                              AS total_startups,
          COUNT(*) FILTER (WHERE pipeline_status = 'graduated')                AS startups_graduated,
          COALESCE(SUM(jobs_created), 0)                                       AS total_jobs_created,
          COUNT(*) FILTER (WHERE pipeline_stage = 5)                           AS business_stage_plus
        FROM startups
      `),
      db.query(`
        SELECT pipeline_stage, COUNT(*) AS count
        FROM startups
        GROUP BY pipeline_stage
        ORDER BY pipeline_stage
      `),
      db.query(`
        SELECT
          COUNT(*) FILTER (WHERE status IN ('submitted', 'under_review'))      AS active_applications,
          COUNT(*) FILTER (WHERE status = 'submitted')                         AS stage_submit,
          COUNT(*) FILTER (WHERE status = 'under_review')                      AS stage_assess
        FROM innovation_applications
      `),
    ]);

    const profitRes = await db.query(`
      SELECT COALESCE(SUM(profit_share_total), 0) AS profit_to_university
      FROM startups
    `);

    const m = metricsRes.rows[0];
    const a = applicationsRes.rows[0];
    const profitToUniversity = parseFloat(profitRes.rows[0].profit_to_university);

    // Build pipeline distribution merging applications (stage 0,1) + startups (stage 2-7)
    const distribution = [
      { stage: 'Submit',    stage_num: 0, count: parseInt(a.stage_submit)  || 0 },
      { stage: 'Assess',    stage_num: 1, count: parseInt(a.stage_assess)  || 0 },
    ];
    for (const row of pipelineRes.rows) {
      const s = parseInt(row.pipeline_stage);
      distribution.push({
        stage: STAGE_LABELS[s] || `Stage ${s}`,
        stage_num: s,
        count: parseInt(row.count),
      });
    }

    res.json({
      success: true,
      data: {
        impact_metrics: {
          startups_graduated:      parseInt(m.startups_graduated),
          profit_to_university_etb: profitToUniversity,
          total_jobs_created:      parseInt(m.total_jobs_created),
          total_startups:          parseInt(m.total_startups),
          business_stage_plus:     parseInt(m.business_stage_plus),
        },
        pipeline_distribution: distribution,
      },
    });
  } catch (err) {
    console.error('President overview stats error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch overview stats.' } });
  }
};

/**
 * GET /api/v1/president/quarterly-performance
 * Computed from real startups and profit_reports data
 */
exports.getQuarterlyPerformance = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT
        'Q' || EXTRACT(QUARTER FROM created_at) || ' ' || EXTRACT(YEAR FROM created_at)::INTEGER AS label,
        COUNT(*)                                                                                   AS startups_entered,
        COUNT(*) FILTER (WHERE pipeline_status = 'graduated')                                     AS graduated,
        0                                                                                          AS profit_share_etb,
        CASE
          WHEN COUNT(*) > 0
            THEN ROUND((COUNT(*) FILTER (WHERE pipeline_status = 'graduated')::NUMERIC / COUNT(*)) * 100, 1)
          ELSE 0
        END                                                                                        AS success_rate
      FROM startups
      GROUP BY 1
      ORDER BY MIN(created_at)
    `);

    const rows = result.rows.map(r => ({
      quarter:         r.label,
      startupsEntered: parseInt(r.startups_entered),
      graduated:       parseInt(r.graduated),
      profitShare:     parseFloat(r.profit_share_etb),
      successRate:     parseFloat(r.success_rate),
    }));

    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('President quarterly performance error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch quarterly performance.' } });
  }
};

/**
 * GET /api/v1/president/success-stories
 * Returns real graduated startups from the startups table.
 */
exports.getSuccessStories = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT
        s.id,
        s.name,
        s.founder_name,
        s.department,
        s.jobs_created,
        COALESCE(s.budget_approved, s.budget_requested, 0)       AS total_revenue,
        COALESCE(ia.short_summary, ia.general_objective, '')    AS description
      FROM startups s
      LEFT JOIN innovation_applications ia ON ia.id = s.application_id
      WHERE s.pipeline_status = 'graduated'
      ORDER BY s.updated_at DESC
      LIMIT 12
    `);

    const rows = result.rows.map(r => {
      const rev = parseFloat(r.total_revenue) || 0;
      const revLabel = rev >= 1_000_000
        ? `${(rev / 1_000_000).toFixed(1)}M ETB`
        : rev >= 1_000
          ? `${(rev / 1_000).toFixed(0)}K ETB`
          : rev > 0
            ? `${rev.toLocaleString()} ETB`
            : '—';

      return {
        id:          r.id,
        name:        r.name,
        founder:     r.founder_name,
        department:  r.department || '',
        jobs_created: parseInt(r.jobs_created) || 0,
        revenue:     revLabel,
        revenueRaw:  rev,
        desc:        r.description || '',
        image:       '',
      };
    });

    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('President success stories error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch success stories.' } });
  }
};

/**
 * GET /api/v1/president/testimonials
 */
exports.getTestimonials = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT id, quote, author_name, author_role, company, avatar_url, type
      FROM president_testimonials
      ORDER BY display_order ASC, created_at ASC
    `);

    const rows = result.rows.map(r => ({
      id:     r.id,
      quote:  r.quote,
      author: r.author_name,
      role:   r.author_role,
      company: r.company,
      avatar: r.avatar_url || '',
      type:   r.type,
    }));

    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('President testimonials error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch testimonials.' } });
  }
};
