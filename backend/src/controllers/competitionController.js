const db = require('../config/db');

/**
 * Get all competitions
 * GET /api/v1/competitions
 */
exports.getCompetitions = async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM competitions ORDER BY date DESC');
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get competitions error:', error);
    res.status(500).json({ success: false, error: { message: 'Failed to fetch competitions' } });
  }
};

/**
 * Create a new competition (Coordinator only)
 * POST /api/v1/competitions
 */
exports.createCompetition = async (req, res) => {
  try {
    const { name, date } = req.body;
    const result = await db.query(
      'INSERT INTO competitions (name, date, status) VALUES ($1, $2, $3) RETURNING *',
      [name, date, 'upcoming']
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Create competition error:', error);
    res.status(500).json({ success: false, error: { message: 'Failed to create competition' } });
  }
};

/**
 * Submit pitch score
 * POST /api/v1/competitions/:id/evaluate
 */
exports.submitPitchScore = async (req, res) => {
  try {
    const { id } = req.params;
    const { project_id, score, feedback } = req.body;
    const judge_id = req.user.id;

    const result = await db.query(
      `INSERT INTO pitch_evaluations (project_id, competition_id, judge_id, score, feedback) 
       VALUES ($1, $2, $3, $4, $5) 
       ON CONFLICT (project_id, competition_id, judge_id) 
       DO UPDATE SET score = EXCLUDED.score, feedback = EXCLUDED.feedback RETURNING *`,
      [project_id, id, judge_id, score, feedback]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Submit pitch score error:', error);
    res.status(500).json({ success: false, error: { message: 'Failed to submit score' } });
  }
};

/**
 * Finalize competition and advance winners to Stage 4
 * POST /api/v1/competitions/:id/finalize
 */
exports.finalizeCompetition = async (req, res) => {
  try {
    const { id } = req.params;
    const { winning_project_ids } = req.body; // Array of winning project UUIDs

    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');

      // Update competition status
      await client.query("UPDATE competitions SET status = 'completed' WHERE id = $1", [id]);

      // Advance winners to Stage 4 (Proposal & Budget)
      if (winning_project_ids && winning_project_ids.length > 0) {
        await client.query(
          "UPDATE projects SET current_stage = 4, updated_at = NOW() WHERE id = ANY($1::uuid[])",
          [winning_project_ids]
        );
      }

      await client.query('COMMIT');
      res.json({ success: true, message: 'Competition finalized and winners advanced to Stage 4.' });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Finalize competition error:', error);
    res.status(500).json({ success: false, error: { message: 'Failed to finalize competition' } });
  }
};
