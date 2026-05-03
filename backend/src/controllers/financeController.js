const db = require('../config/db');

/**
 * Get all budget requests
 * GET /api/v1/finance/budgets
 */
exports.getBudgetRequests = async (req, res) => {
  try {
    const userRole = req.user.role;
    let query = `
      SELECT b.*, p.project_title, a.full_name as applicant_name
      FROM budget_requests b
      JOIN projects p ON b.project_id = p.id
      JOIN innovation_applications a ON p.application_id = a.id
    `;
    let result;

    if (userRole === 'UIL') {
      result = await db.query(`${query} WHERE b.status = 'pending_uil' ORDER BY b.created_at DESC`);
    } else if (userRole === 'VP') {
      result = await db.query(`${query} WHERE b.status = 'pending_vp' ORDER BY b.created_at DESC`);
    } else if (userRole === 'CRD') {
      result = await db.query(`${query} ORDER BY b.created_at DESC`);
    } else if (userRole === 'STU') {
      result = await db.query(`${query} WHERE p.student_id = $1 ORDER BY b.created_at DESC`, [req.user.id]);
    } else {
      result = { rows: [] };
    }

    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get budgets error:', error);
    res.status(500).json({ success: false, error: { message: 'Failed to fetch budget requests' } });
  }
};

/**
 * Submit a budget request (Student/Innovator)
 * POST /api/v1/finance/budgets
 */
exports.submitBudgetRequest = async (req, res) => {
  try {
    const { project_id, amount, justification } = req.body;
    
    // Ensure project belongs to user and is in Stage 4
    const projCheck = await db.query('SELECT * FROM projects WHERE id = $1 AND student_id = $2', [project_id, req.user.id]);
    if (projCheck.rows.length === 0) {
      return res.status(403).json({ success: false, error: { message: 'Unauthorized or project not found' } });
    }

    const result = await db.query(
      `INSERT INTO budget_requests (project_id, amount, justification, status) 
       VALUES ($1, $2, $3, 'pending_coordinator') RETURNING *`,
      [project_id, amount, justification]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Submit budget error:', error);
    res.status(500).json({ success: false, error: { message: 'Failed to submit budget request' } });
  }
};

/**
 * Route budget request (Coordinator)
 * POST /api/v1/finance/budgets/:id/route
 */
exports.routeBudgetRequest = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Fetch request to check amount
    const reqCheck = await db.query('SELECT amount FROM budget_requests WHERE id = $1', [id]);
    if (reqCheck.rows.length === 0) {
      return res.status(404).json({ success: false, error: { message: 'Budget request not found' } });
    }

    const amount = reqCheck.rows[0].amount;
    const nextStatus = amount <= 100000 ? 'pending_uil' : 'pending_vp';

    const result = await db.query(
      "UPDATE budget_requests SET status = $1, coordinator_id = $2, updated_at = NOW() WHERE id = $3 RETURNING *",
      [nextStatus, req.user.id, id]
    );

    res.json({ success: true, data: result.rows[0], routed_to: nextStatus === 'pending_uil' ? 'UIL' : 'VP' });
  } catch (error) {
    console.error('Route budget error:', error);
    res.status(500).json({ success: false, error: { message: 'Failed to route budget request' } });
  }
};

/**
 * Approve or Reject budget request (UIL or VP)
 * POST /api/v1/finance/budgets/:id/evaluate
 */
exports.evaluateBudgetRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { decision, feedback } = req.body; // 'approved' or 'rejected'
    const userRole = req.user.role;

    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ success: false, error: { message: 'Invalid decision' } });
    }

    // Verify role matches status
    const reqCheck = await db.query('SELECT status FROM budget_requests WHERE id = $1', [id]);
    if (reqCheck.rows.length === 0) {
      return res.status(404).json({ success: false, error: { message: 'Budget request not found' } });
    }

    const status = reqCheck.rows[0].status;
    if ((status === 'pending_uil' && userRole !== 'UIL') || (status === 'pending_vp' && userRole !== 'VP')) {
      return res.status(403).json({ success: false, error: { message: 'Unauthorized to evaluate this request' } });
    }

    const result = await db.query(
      "UPDATE budget_requests SET status = $1, reviewer_id = $2, reviewer_feedback = $3, updated_at = NOW() WHERE id = $4 RETURNING *",
      [decision, req.user.id, feedback, id]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Evaluate budget error:', error);
    res.status(500).json({ success: false, error: { message: 'Failed to evaluate budget request' } });
  }
};
