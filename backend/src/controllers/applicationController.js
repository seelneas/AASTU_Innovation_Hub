const db = require('../config/db');
const path = require('path');
const fs = require('fs');
const { createNotificationInternal } = require('./notificationController');

/**
 * Internal helper to register uploaded application files as documents
 */
const registerApplicationDocuments = async (userId, applicationId, files) => {
  if (!files) return;
  
  const docsToInsert = [];
  if (files.gantt_chart && files.gantt_chart[0]) {
    docsToInsert.push({ file: files.gantt_chart[0], type: 'Gantt Chart' });
  }
  if (files.budget_table && files.budget_table[0]) {
    docsToInsert.push({ file: files.budget_table[0], type: 'Budget Table' });
  }

  for (const item of docsToInsert) {
    const { file, type } = item;
    const ext = path.extname(file.originalname).replace('.', '').toUpperCase();
    
    // Check if this specific file is already registered for this app
    const existing = await db.query(
      'SELECT id FROM documents WHERE application_id = $1 AND original_name = $2',
      [applicationId, file.originalname]
    );

    if (existing.rows.length === 0) {
      await db.query(
        `INSERT INTO documents (user_id, application_id, name, original_name, file_path, file_type, file_size, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          userId, 
          applicationId, 
          `${type} - ${file.originalname}`, 
          file.originalname, 
          file.path, 
          ext, 
          file.size,
          'pending'
        ]
      );
    }
  }
};

/**
 * Submit a new innovation project application
 * POST /api/v1/applications
 */
exports.submitApplication = async (req, res) => {
  try {
    const userId = req.user.id;

    const {
      full_name,
      university_name,
      school_college,
      department,
      phone_number,
      email_address,
      submission_date,
      year_of_study,
      project_title,
      short_summary,
      background_justification,
      general_objective,
      specific_objectives,
      application_area,
      methodology,
      expected_output,
      timeline_workplan,
      budget_materials,
      confirmation_checked,
    } = req.body;

    // Validate required fields
    const requiredFields = {
      full_name, university_name, school_college, department,
      phone_number, email_address, submission_date, year_of_study,
      project_title, short_summary, background_justification,
      general_objective, specific_objectives, application_area,
      methodology, expected_output, timeline_workplan, budget_materials
    };

    const missingFields = Object.entries(requiredFields)
      .filter(([, value]) => !value || (typeof value === 'string' && value.trim() === ''))
      .map(([key]) => key);

    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: `Missing required fields: ${missingFields.join(', ')}`
        }
      });
    }

    // Validate confirmation checkbox
    if (confirmation_checked !== true && confirmation_checked !== 'true') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'You must confirm that all information is accurate and original.'
        }
      });
    }

    // Validate year of study
    const validYears = ['1st', '2nd', '3rd', '4th', '5th/MSc/PhD'];
    if (!validYears.includes(year_of_study)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid year of study. Must be one of: ' + validYears.join(', ')
        }
      });
    }

    // Handle file uploads
    let ganttChartPath = null;
    let ganttChartOriginalName = null;
    let budgetTablePath = null;
    let budgetTableOriginalName = null;

    if (req.files) {
      if (req.files.gantt_chart && req.files.gantt_chart[0]) {
        const file = req.files.gantt_chart[0];
        ganttChartPath = file.path;
        ganttChartOriginalName = file.originalname;
      }
      if (req.files.budget_table && req.files.budget_table[0]) {
        const file = req.files.budget_table[0];
        budgetTablePath = file.path;
        budgetTableOriginalName = file.originalname;
      }
    }

    // Check if there's an existing draft to update
    const draftId = req.body.draft_id;
    let result;

    if (draftId) {
      // Update existing draft to submitted
      result = await db.query(
        `UPDATE innovation_applications SET
          full_name = $1, university_name = $2, school_college = $3, department = $4,
          phone_number = $5, email_address = $6, submission_date = $7, year_of_study = $8,
          project_title = $9, short_summary = $10, background_justification = $11,
          general_objective = $12, specific_objectives = $13, application_area = $14,
          methodology = $15, expected_output = $16, timeline_workplan = $17,
          budget_materials = $18, confirmation_checked = $19, status = 'submitted',
          last_completed_step = 6,
          gantt_chart_path = COALESCE($20, gantt_chart_path),
          gantt_chart_original_name = COALESCE($21, gantt_chart_original_name),
          budget_table_path = COALESCE($22, budget_table_path),
          budget_table_original_name = COALESCE($23, budget_table_original_name),
          updated_at = NOW()
        WHERE id = $24 AND user_id = $25 AND status = 'draft'
        RETURNING *`,
        [
          full_name, university_name, school_college, department,
          phone_number, email_address, submission_date || new Date().toISOString().split('T')[0],
          year_of_study, project_title,
          short_summary, background_justification, general_objective, specific_objectives,
          application_area, methodology, expected_output, timeline_workplan,
          budget_materials, true,
          ganttChartPath, ganttChartOriginalName,
          budgetTablePath, budgetTableOriginalName,
          draftId, userId
        ]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Draft not found or already submitted.' }
        });
      }

      // Register documents
      await registerApplicationDocuments(userId, draftId, req.files);
    } else {
      result = await db.query(
        `INSERT INTO innovation_applications (
          user_id, full_name, university_name, school_college, department,
          phone_number, email_address, submission_date, year_of_study, project_title,
          short_summary, background_justification, general_objective, specific_objectives,
          application_area, methodology, expected_output, timeline_workplan,
          gantt_chart_path, gantt_chart_original_name,
          budget_materials, budget_table_path, budget_table_original_name,
          confirmation_checked, status, last_completed_step
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)
        RETURNING *`,
        [
          userId, full_name, university_name, school_college, department,
          phone_number, email_address, submission_date || new Date().toISOString().split('T')[0],
          year_of_study, project_title,
          short_summary, background_justification, general_objective, specific_objectives,
          application_area, methodology, expected_output, timeline_workplan,
          ganttChartPath, ganttChartOriginalName,
          budget_materials, budgetTablePath, budgetTableOriginalName,
          true, 'submitted', 6
        ]
      );
      
      // Register documents for new application
      await registerApplicationDocuments(userId, result.rows[0].id, req.files);
    }

    // Create notification for user
    await createNotificationInternal(
      userId, 'success',
      'Application Submitted',
      `Your application "${project_title}" has been submitted successfully and is now under review.`,
      '/dashboard/innovator'
    );

    res.status(201).json({
      success: true,
      message: 'Innovation application submitted successfully.',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Submit application error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to submit application. Please try again.'
      }
    });
  }
};

/**
 * Save application as draft
 * POST /api/v1/applications/draft
 */
exports.saveDraft = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      full_name, university_name, school_college, department,
      phone_number, email_address, submission_date, year_of_study,
      project_title, short_summary, background_justification,
      general_objective, specific_objectives, application_area,
      methodology, expected_output, timeline_workplan, budget_materials,
      last_completed_step
    } = req.body;

    // Handle file uploads
    let ganttChartPath = null;
    let ganttChartOriginalName = null;
    let budgetTablePath = null;
    let budgetTableOriginalName = null;

    if (req.files) {
      if (req.files.gantt_chart && req.files.gantt_chart[0]) {
        const file = req.files.gantt_chart[0];
        ganttChartPath = file.path;
        ganttChartOriginalName = file.originalname;
      }
      if (req.files.budget_table && req.files.budget_table[0]) {
        const file = req.files.budget_table[0];
        budgetTablePath = file.path;
        budgetTableOriginalName = file.originalname;
      }
    }

    const result = await db.query(
      `INSERT INTO innovation_applications (
        user_id, full_name, university_name, school_college, department,
        phone_number, email_address, submission_date, year_of_study, project_title,
        short_summary, background_justification, general_objective, specific_objectives,
        application_area, methodology, expected_output, timeline_workplan,
        gantt_chart_path, gantt_chart_original_name,
        budget_materials, budget_table_path, budget_table_original_name,
        confirmation_checked, status, last_completed_step
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26)
      RETURNING *`,
      [
        userId,
        full_name || null, university_name || null, school_college || null, department || null,
        phone_number || null, email_address || null,
        submission_date || new Date().toISOString().split('T')[0],
        year_of_study || null, project_title || null,
        short_summary || null, background_justification || null,
        general_objective || null, specific_objectives || null,
        application_area || null, methodology || null,
        expected_output || null, timeline_workplan || null,
        ganttChartPath, ganttChartOriginalName,
        budget_materials || null, budgetTablePath, budgetTableOriginalName,
        false, 'draft', last_completed_step || 1
      ]
    );

    // Register documents for the draft
    await registerApplicationDocuments(userId, result.rows[0].id, req.files);

    res.status(201).json({
      success: true,
      message: 'Draft saved successfully.',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Save draft error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to save draft.' }
    });
  }
};

/**
 * Update an existing draft
 * PUT /api/v1/applications/:id/draft
 */
exports.updateDraft = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const {
      full_name, university_name, school_college, department,
      phone_number, email_address, submission_date, year_of_study,
      project_title, short_summary, background_justification,
      general_objective, specific_objectives, application_area,
      methodology, expected_output, timeline_workplan, budget_materials,
      last_completed_step
    } = req.body;

    // Handle file uploads
    let ganttChartPath = null;
    let ganttChartOriginalName = null;
    let budgetTablePath = null;
    let budgetTableOriginalName = null;

    if (req.files) {
      if (req.files.gantt_chart && req.files.gantt_chart[0]) {
        const file = req.files.gantt_chart[0];
        ganttChartPath = file.path;
        ganttChartOriginalName = file.originalname;
      }
      if (req.files.budget_table && req.files.budget_table[0]) {
        const file = req.files.budget_table[0];
        budgetTablePath = file.path;
        budgetTableOriginalName = file.originalname;
      }
    }

    const result = await db.query(
      `UPDATE innovation_applications SET
        full_name = COALESCE($1, full_name),
        university_name = COALESCE($2, university_name),
        school_college = COALESCE($3, school_college),
        department = COALESCE($4, department),
        phone_number = COALESCE($5, phone_number),
        email_address = COALESCE($6, email_address),
        submission_date = COALESCE($7, submission_date),
        year_of_study = COALESCE($8, year_of_study),
        project_title = COALESCE($9, project_title),
        short_summary = COALESCE($10, short_summary),
        background_justification = COALESCE($11, background_justification),
        general_objective = COALESCE($12, general_objective),
        specific_objectives = COALESCE($13, specific_objectives),
        application_area = COALESCE($14, application_area),
        methodology = COALESCE($15, methodology),
        expected_output = COALESCE($16, expected_output),
        timeline_workplan = COALESCE($17, timeline_workplan),
        budget_materials = COALESCE($18, budget_materials),
        last_completed_step = COALESCE($19, last_completed_step),
        gantt_chart_path = COALESCE($20, gantt_chart_path),
        gantt_chart_original_name = COALESCE($21, gantt_chart_original_name),
        budget_table_path = COALESCE($22, budget_table_path),
        budget_table_original_name = COALESCE($23, budget_table_original_name),
        updated_at = NOW()
      WHERE id = $24 AND user_id = $25 AND status = 'draft'
      RETURNING *`,
      [
        full_name || null, university_name || null, school_college || null, department || null,
        phone_number || null, email_address || null,
        submission_date || null,
        year_of_study || null, project_title || null,
        short_summary || null, background_justification || null,
        general_objective || null, specific_objectives || null,
        application_area || null, methodology || null,
        expected_output || null, timeline_workplan || null,
        budget_materials || null,
        last_completed_step || null,
        ganttChartPath, ganttChartOriginalName,
        budgetTablePath, budgetTableOriginalName,
        id, userId
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Draft not found or already submitted.' }
      });
    }

    // Register documents
    await registerApplicationDocuments(userId, id, req.files);

    res.json({
      success: true,
      message: 'Draft updated successfully.',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Update draft error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update draft.' }
    });
  }
};

/**
 * Get the current user's active draft (if any)
 * GET /api/v1/applications/draft
 */
exports.getDraft = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await db.query(
      `SELECT * FROM innovation_applications
       WHERE user_id = $1 AND status = 'draft'
       ORDER BY updated_at DESC
       LIMIT 1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.json({ success: true, data: null });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Get draft error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch draft.' }
    });
  }
};

/**
 * Delete a draft
 * DELETE /api/v1/applications/:id/draft
 */
exports.deleteDraft = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const result = await db.query(
      'DELETE FROM innovation_applications WHERE id = $1 AND user_id = $2 AND status = $3 RETURNING id',
      [id, userId, 'draft']
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Draft not found.' }
      });
    }

    res.json({ success: true, message: 'Draft deleted successfully.' });
  } catch (error) {
    console.error('Delete draft error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to delete draft.' }
    });
  }
};

/**
 * Get all applications for the current user
 * GET /api/v1/applications/my
 */
exports.getMyApplications = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await db.query(
      `SELECT id, project_title, full_name, status, submission_date, created_at, updated_at, last_completed_step
       FROM innovation_applications
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );

    res.json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Get my applications error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to fetch applications.'
      }
    });
  }
};

/**
 * Get dashboard stats for the current innovator
 * GET /api/v1/applications/dashboard-stats
 */
exports.getDashboardStats = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get application counts by status
    const appStats = await db.query(
      `SELECT 
        COUNT(*) as total_applications,
        COUNT(*) FILTER (WHERE status = 'submitted') as submitted,
        COUNT(*) FILTER (WHERE status = 'under_review') as under_review,
        COUNT(*) FILTER (WHERE status = 'approved') as approved,
        COUNT(*) FILTER (WHERE status = 'rejected') as rejected,
        COUNT(*) FILTER (WHERE status = 'revision_requested') as revision_requested,
        COUNT(*) FILTER (WHERE status = 'draft') as drafts
       FROM innovation_applications
       WHERE user_id = $1`,
      [userId]
    );

    // Get recent applications
    const recentApps = await db.query(
      `SELECT id, project_title, status, submission_date, created_at, updated_at
       FROM innovation_applications
       WHERE user_id = $1 AND status != 'draft'
       ORDER BY updated_at DESC
       LIMIT 5`,
      [userId]
    );

    // Get unread notification count
    const notifCount = await db.query(
      'SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND is_read = FALSE',
      [userId]
    );

    // Get recent notifications
    const recentNotifs = await db.query(
      `SELECT id, type, title, message, link, is_read, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 4`,
      [userId]
    );

    // Get document count and recent docs
    const docStats = await db.query(
      `SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status = 'pending') as pending,
        COUNT(*) FILTER (WHERE status = 'approved') as approved,
        COUNT(*) FILTER (WHERE status = 'rejected') as rejected
       FROM documents
       WHERE user_id = $1`,
      [userId]
    );

    const recentDocs = await db.query(
      `SELECT id, name, file_type, file_size, status, uploaded_at
       FROM documents
       WHERE user_id = $1
       ORDER BY uploaded_at DESC
       LIMIT 4`,
      [userId]
    );

    res.json({
      success: true,
      data: {
        applications: {
          stats: appStats.rows[0],
          recent: recentApps.rows
        },
        notifications: {
          unread_count: parseInt(notifCount.rows[0].count),
          recent: recentNotifs.rows
        },
        documents: {
          stats: docStats.rows[0],
          recent: recentDocs.rows
        }
      }
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch dashboard stats.' }
    });
  }
};

/**
 * Get a single application by ID (must belong to user or user must be admin)
 * GET /api/v1/applications/:id
 */
exports.getApplication = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    // Admins/coordinators can view any application
    const adminRoles = ['CRD', 'ADV', 'UIL', 'VP', 'PRES'];
    
    let result;
    if (adminRoles.includes(userRole)) {
      result = await db.query(
        `SELECT a.*, u.full_name as applicant_name, u.email as applicant_email
         FROM innovation_applications a
         JOIN users u ON a.user_id = u.id
         WHERE a.id = $1`,
        [id]
      );
    } else {
      result = await db.query(
        `SELECT * FROM innovation_applications WHERE id = $1 AND user_id = $2`,
        [id, userId]
      );
    }

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Application not found.'
        }
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Get application error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to fetch application.'
      }
    });
  }
};

/**
 * Get all applications (admin only)
 * GET /api/v1/applications
 */
exports.getAllApplications = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT a.id, a.project_title, a.full_name, a.department, a.university_name,
             a.status, a.submission_date, a.created_at, a.year_of_study,
             u.email as applicant_email
      FROM innovation_applications a
      JOIN users u ON a.user_id = u.id
    `;
    const params = [];

    if (status) {
      params.push(status);
      query += ` WHERE a.status = $${params.length}`;
    }

    query += ` ORDER BY a.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const result = await db.query(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM innovation_applications';
    const countParams = [];
    if (status) {
      countParams.push(status);
      countQuery += ` WHERE status = $1`;
    }
    const countResult = await db.query(countQuery, countParams);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        total: parseInt(countResult.rows[0].count),
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(countResult.rows[0].count / limit)
      }
    });
  } catch (error) {
    console.error('Get all applications error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to fetch applications.'
      }
    });
  }
};

/**
 * Update application status (admin only)
 * PATCH /api/v1/applications/:id/status
 */
exports.updateApplicationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reviewer_notes } = req.body;
    const reviewerId = req.user.id;

    const validStatuses = ['under_review', 'approved', 'rejected', 'revision_requested'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid status. Must be one of: ' + validStatuses.join(', ')
        }
      });
    }

    const result = await db.query(
      `UPDATE innovation_applications 
       SET status = $1, reviewer_notes = $2, reviewed_by = $3, reviewed_at = NOW(), updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [status, reviewer_notes || null, reviewerId, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Application not found.'
        }
      });
    }

    // Send notification to the applicant
    const app = result.rows[0];
    const notifTypes = {
      under_review: { type: 'info', title: 'Application Under Review', msg: `Your application "${app.project_title}" is now being reviewed.` },
      approved: { type: 'success', title: 'Application Approved!', msg: `Congratulations! Your application "${app.project_title}" has been approved.` },
      rejected: { type: 'error', title: 'Application Rejected', msg: `Your application "${app.project_title}" was not approved. Check reviewer notes for details.` },
      revision_requested: { type: 'warning', title: 'Revision Requested', msg: `Your application "${app.project_title}" requires revisions. Please review the feedback and resubmit.` }
    };

    const notif = notifTypes[status];
    if (notif) {
      await createNotificationInternal(
        app.user_id, notif.type, notif.title, notif.msg, '/dashboard/innovator'
      );
    }

    res.json({
      success: true,
      message: `Application status updated to ${status}.`,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Update application status error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to update application status.'
      }
    });
  }
};
