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
          COUNT(*) FILTER (WHERE pipeline_stage >= 6)                          AS business_stage_plus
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
      SELECT COALESCE(SUM(university_share), 0) AS profit_to_university
      FROM profit_reports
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
 * Historical quarterly snapshots
 */
exports.getQuarterlyPerformance = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT
        quarter,
        year,
        startups_entered,
        graduated,
        profit_share_etb,
        success_rate
      FROM quarterly_program_snapshots
      ORDER BY year ASC, quarter ASC
    `);

    const rows = result.rows.map(r => ({
      quarter:          `${r.quarter} ${r.year}`,
      startupsEntered:  parseInt(r.startups_entered),
      graduated:        parseInt(r.graduated),
      profitShare:      parseFloat(r.profit_share_etb),
      successRate:      parseFloat(r.success_rate),
    }));

    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('President quarterly performance error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch quarterly performance.' } });
  }
};

/**
 * GET /api/v1/president/success-stories
 */
exports.getSuccessStories = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT id, startup_name, founder_name, annual_revenue_etb, description, image_url
      FROM success_stories
      ORDER BY display_order ASC, created_at ASC
    `);

    const rows = result.rows.map(r => ({
      id:                r.id,
      name:              r.startup_name,
      founder:           r.founder_name,
      revenue:           `${(parseFloat(r.annual_revenue_etb) / 1000000).toFixed(1)}M ETB/year`,
      revenueRaw:        parseFloat(r.annual_revenue_etb),
      desc:              r.description,
      image:             r.image_url || '',
    }));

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
