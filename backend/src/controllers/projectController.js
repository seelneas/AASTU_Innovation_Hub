const db = require('../config/db');

/**
 * Get all active projects for the current user
 * GET /api/v1/projects
 */
exports.getMyProjects = async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    let query = `
      SELECT p.*, a.full_name as applicant_name, a.department, u.email as applicant_email
      FROM projects p
      JOIN innovation_applications a ON p.application_id = a.id
      JOIN users u ON p.student_id = u.id
    `;
    const params = [userId];

    if (userRole === 'STU') {
      query += ` WHERE p.student_id = $1`;
    } else if (userRole === 'MTR') {
      query += ` WHERE p.mentor_id = $1`;
    } else if (userRole === 'ADV') {
      query += ` WHERE p.advisor_id = $1`;
    } else {
      // Coordinators and above see all projects
      params.pop(); // Remove userId from params
    }

    query += ` ORDER BY p.updated_at DESC`;

    const result = await db.query(query, params);

    res.json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Get my projects error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch projects.' }
    });
  }
};

/**
 * Get a single project by ID
 * GET /api/v1/projects/:id
 */
exports.getProjectById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await db.query(
      `SELECT p.*, a.full_name as applicant_name, a.department 
       FROM projects p
       JOIN innovation_applications a ON p.application_id = a.id
       WHERE p.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Project not found.' }
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch project.' }
    });
  }
};

/**
 * Submit a prototype log for a project (Stage 2)
 * POST /api/v1/projects/:id/prototype-logs
 */
exports.submitPrototypeLog = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, blockers, month_number } = req.body;
    const userId = req.user.id;

    // Verify project ownership and stage
    const projectResult = await db.query('SELECT * FROM projects WHERE id = $1 AND student_id = $2', [id, userId]);
    if (projectResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Project not found or unauthorized.' }
      });
    }

    const project = projectResult.rows[0];
    if (project.current_stage !== 2) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Project is not in the prototyping stage.' }
      });
    }

    const result = await db.query(
      `INSERT INTO prototype_logs (project_id, title, description, blockers, month_number)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [id, title, description, blockers, month_number]
    );

    res.status(201).json({
      success: true,
      message: 'Prototype log submitted successfully.',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Submit prototype log error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to submit prototype log.' }
    });
  }
};

/**
 * Get prototype logs for a project
 * GET /api/v1/projects/:id/prototype-logs
 */
exports.getPrototypeLogs = async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await db.query(
      `SELECT * FROM prototype_logs WHERE project_id = $1 ORDER BY month_number ASC, created_at ASC`,
      [id]
    );

    res.json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Get prototype logs error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch prototype logs.' }
    });
  }
};
