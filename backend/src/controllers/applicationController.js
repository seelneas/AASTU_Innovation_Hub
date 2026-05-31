const db = require('../config/db');
const fs = require('fs');
const { resolveUploadPath } = require('../utils/uploadPaths');
const {
  normalizeApplicationArea,
  applicationAreaIsEmpty,
} = require('../utils/applicationAreaStorage');
const { createNotificationInternal } = require('./notificationController');

/** Single-institution platform — stored in DB but not collected from applicants */
const DEFAULT_UNIVERSITY_NAME = 'Addis Ababa Science and Technology University';
const VALID_YEARS_OF_STUDY = ['1st', '2nd', '3rd', '4th', '5th/MSc/PhD'];

const isBlank = (value) =>
  value === undefined || value === null || (typeof value === 'string' && value.trim() === '');

async function resolveApplicantType(userId, draftId, bodyType) {
  if (bodyType === 'staff' || bodyType === 'student') return bodyType;
  if (draftId) {
    const row = await db.query(
      `SELECT applicant_type FROM innovation_applications WHERE id = $1 AND user_id = $2`,
      [draftId, userId]
    );
    const t = row.rows[0]?.applicant_type;
    if (t === 'staff' || t === 'student') return t;
  }
  return 'student';
}

function buildSubmitRequiredFields(payload, applicantType) {
  const {
    full_name,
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
  } = payload;

  const required = {
    full_name,
    phone_number,
    email_address,
    submission_date,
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
  };

  if (applicantType === 'student') {
    required.school_college = school_college;
    required.department = department;
    required.year_of_study = year_of_study;
  }

  return required;
}

function normalizeYearOfStudy(yearOfStudy, applicantType) {
  if (applicantType === 'staff') {
    return isBlank(yearOfStudy) ? null : String(yearOfStudy).trim();
  }
  return isBlank(yearOfStudy) ? null : String(yearOfStudy).trim();
}

function validateYearOfStudy(yearOfStudy, applicantType) {
  if (applicantType === 'staff') {
    return { ok: true, value: null };
  }
  const normalized = normalizeYearOfStudy(yearOfStudy, applicantType);
  if (!normalized || !VALID_YEARS_OF_STUDY.includes(normalized)) {
    return {
      ok: false,
      message: 'Invalid year of study. Must be one of: ' + VALID_YEARS_OF_STUDY.join(', '),
    };
  }
  return { ok: true, value: normalized };
}

/**
 * GET /api/v1/applications/window-status
 * Public (any authenticated user) endpoint to check the current window state.
 */
exports.getWindowStatus = async (_req, res) => {
  try {
    const result = await checkApplicationWindow();
    res.json({ success: true, data: result });
  } catch (err) {
    console.error('Window status error:', err);
    res.status(500).json({ success: false, error: 'Failed to check window status.' });
  }
};

/**
 * Check if the application window is currently open.
 * Returns { open: true } or { open: false, reason: string }
 */
const checkApplicationWindow = async () => {
  const windowResult = await db.query(
    `SELECT * FROM application_windows WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1`
  );

  if (windowResult.rows.length === 0) {
    return { open: false, reason: 'No application window has been opened by the coordinator yet.' };
  }

  const win = windowResult.rows[0];
  const now = new Date();

  if (now < new Date(win.open_date)) {
    return { open: false, reason: 'The application window has not opened yet.' };
  }

  if (win.close_date && now > new Date(win.close_date)) {
    return { open: false, reason: 'The application window has closed.' };
  }

  if (win.max_projects) {
    const countResult = await db.query(
      `SELECT COUNT(*) FROM innovation_applications WHERE status != 'draft'`
    );
    if (parseInt(countResult.rows[0].count) >= win.max_projects) {
      return { open: false, reason: `The maximum number of projects (${win.max_projects}) has been reached.` };
    }
  }

  return {
    open: true,
    window: win,
    student_form_config: win.student_form_config || null,
    staff_form_config:   win.staff_form_config   || null,
  };
};

/**
 * Assign mentors by application area (treated as department).
 * - Single area  → up to 3 least-loaded mentors from that area.
 * - Multiple areas → 1 least-loaded mentor per area (no duplicates).
 * Falls back to coordinator notification for any area with no mentor.
 */
const autoAssignMentorsByArea = async (applicationId, applicationArea, _applicantUserId, projectTitle) => {
  // Parse application_area — stored as JSON array string or plain string
  let areas = [];
  if (typeof applicationArea === 'string') {
    try {
      const parsed = JSON.parse(applicationArea);
      areas = Array.isArray(parsed) ? parsed : [applicationArea];
    } catch {
      areas = [applicationArea];
    }
  } else if (Array.isArray(applicationArea)) {
    areas = applicationArea;
  }
  const uniqueAreas = [...new Set(areas.map(a => (a || '').trim()).filter(Boolean))];

  if (uniqueAreas.length === 0) {
    const coordinators = await db.query(`SELECT id FROM users WHERE role = 'CRD'`);
    await Promise.all(coordinators.rows.map(c =>
      createNotificationInternal(c.id, 'warning',
        'Manual Mentor Assignment Required',
        `No application area specified for "${projectTitle}". Please assign mentors manually.`,
        '/dashboard/coordinator?tab=assignments')
    ));
    return [];
  }

  const assignedMentorIds = new Set();
  const assignments = []; // { mentor, area }

  if (uniqueAreas.length === 1) {
    // Single area: assign num_evaluators least-loaded mentors (set on the active window, default 3)
    const area = uniqueAreas[0];
    const windowRes = await db.query(`SELECT num_evaluators FROM application_windows WHERE is_active = TRUE LIMIT 1`);
    const numEvaluators = windowRes.rows.length > 0 ? (windowRes.rows[0].num_evaluators ?? 3) : 3;
    const result = await db.query(
      `SELECT u.id, u.full_name, COUNT(ma.id) AS load
       FROM users u
       LEFT JOIN mentor_assignments ma ON u.id = ma.mentor_id AND ma.is_active = TRUE
       WHERE u.role = 'MTR' AND u.department = $1
       GROUP BY u.id, u.full_name
       ORDER BY load ASC
       LIMIT $2`,
      [area, numEvaluators]
    );
    if (result.rows.length === 0) {
      const coordinators = await db.query(`SELECT id FROM users WHERE role = 'CRD'`);
      await Promise.all(coordinators.rows.map(c =>
        createNotificationInternal(c.id, 'warning',
          'Manual Mentor Assignment Required',
          `No mentors found for area "${area}". Please assign mentors manually to "${projectTitle}".`,
          '/dashboard/coordinator?tab=assignments')
      ));
    }
    for (const mentor of result.rows) {
      assignments.push({ mentor, area });
      assignedMentorIds.add(mentor.id);
    }
  } else {
    // Multiple areas: 1 mentor per area, no duplicates across areas
    for (const area of uniqueAreas) {
      const exclusions = assignedMentorIds.size > 0
        ? `AND u.id NOT IN (${[...assignedMentorIds].map((_, i) => `$${i + 2}`).join(',')})`
        : '';
      const result = await db.query(
        `SELECT u.id, u.full_name, COUNT(ma.id) AS load
         FROM users u
         LEFT JOIN mentor_assignments ma ON u.id = ma.mentor_id AND ma.is_active = TRUE
         WHERE u.role = 'MTR' AND u.department = $1 ${exclusions}
         GROUP BY u.id, u.full_name
         ORDER BY load ASC
         LIMIT 1`,
        [area, ...[...assignedMentorIds]]
      );
      if (result.rows.length === 0) {
        const coordinators = await db.query(`SELECT id FROM users WHERE role = 'CRD'`);
        await Promise.all(coordinators.rows.map(c =>
          createNotificationInternal(c.id, 'warning',
            'Manual Mentor Assignment Required',
            `No mentor found for area "${area}" on "${projectTitle}". Please assign one manually.`,
            '/dashboard/coordinator?tab=assignments')
        ));
      } else {
        const mentor = result.rows[0];
        assignments.push({ mentor, area });
        assignedMentorIds.add(mentor.id);
      }
    }
  }

  if (assignments.length === 0) return [];

  // Insert all assignment rows
  for (const { mentor, area } of assignments) {
    await db.query(
      `INSERT INTO mentor_assignments (application_id, mentor_id, assigned_by, is_active, application_area)
       VALUES ($1, $2, NULL, TRUE, $3)
       ON CONFLICT (application_id, mentor_id) DO UPDATE
         SET is_active = TRUE, assigned_at = NOW(), application_area = EXCLUDED.application_area`,
      [applicationId, mentor.id, area]
    );
  }

  // Update denormalized field with the first assigned mentor
  await db.query(
    `UPDATE innovation_applications SET assigned_mentor_id = $1 WHERE id = $2`,
    [assignments[0].mentor.id, applicationId]
  );

  // Notify each assigned mentor
  for (const { mentor, area } of assignments) {
    await createNotificationInternal(
      mentor.id, 'info',
      'New Application Assigned for Review',
      `A new project "${projectTitle}" has been assigned to you for evaluation (area: ${area}). Please review it from your dashboard.`,
      '/dashboard/mentor'
    );
  }

  // No notification to the innovator at this stage — they will be notified
  // once a journey mentor is assigned after the evaluation is complete.

  return assignments.map(a => a.mentor);
};



/**
 * Submit a new innovation project application
 * POST /api/v1/applications
 */
exports.submitApplication = async (req, res) => {
  try {
    const userId = req.user.id;

    const {
      applicant_type: bodyApplicantType,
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

    const draftId = req.body.draft_id;

    // Check the application window for all submissions
    const windowCheck = await checkApplicationWindow();
    if (!windowCheck.open) {
      return res.status(400).json({
        success: false,
        error: { code: 'WINDOW_CLOSED', message: windowCheck.reason }
      });
    }

    const resolvedUniversityName =
      (typeof university_name === 'string' && university_name.trim()) || DEFAULT_UNIVERSITY_NAME;

    const applicantType = await resolveApplicantType(userId, draftId, bodyApplicantType);

    const requiredFields = buildSubmitRequiredFields(
      {
        full_name,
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
      },
      applicantType
    );

    const normalizedApplicationArea = normalizeApplicationArea(application_area);

    const missingFields = Object.entries(requiredFields)
      .filter(([key, value]) => {
        if (key === 'application_area') return applicationAreaIsEmpty(value);
        return isBlank(value);
      })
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

    const yearCheck = validateYearOfStudy(year_of_study, applicantType);
    if (!yearCheck.ok) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: yearCheck.message
        }
      });
    }
    const storedYearOfStudy = yearCheck.value;

    const storedSchoolCollege = applicantType === 'staff' ? null : (isBlank(school_college) ? null : String(school_college).trim());
    const storedDepartment = applicantType === 'staff' ? null : (isBlank(department) ? null : String(department).trim());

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
    let result;

    if (draftId) {

      // Update existing draft to submitted; clear prior review data
      result = await db.query(
        `UPDATE innovation_applications SET
          applicant_type = COALESCE($1, applicant_type),
          full_name = $2, university_name = $3, school_college = $4, department = $5,
          phone_number = $6, email_address = $7, submission_date = $8, year_of_study = $9,
          project_title = $10, short_summary = $11, background_justification = $12,
          general_objective = $13, specific_objectives = $14, application_area = $15,
          methodology = $16, expected_output = $17, timeline_workplan = $18,
          budget_materials = $19, confirmation_checked = $20, status = 'submitted',
          last_completed_step = 6,
          reviewer_notes = NULL, reviewed_by = NULL, reviewed_at = NULL,
          gantt_chart_path = COALESCE($21, gantt_chart_path),
          gantt_chart_original_name = COALESCE($22, gantt_chart_original_name),
          budget_table_path = COALESCE($23, budget_table_path),
          budget_table_original_name = COALESCE($24, budget_table_original_name),
          updated_at = NOW()
        WHERE id = $25 AND user_id = $26 AND status = 'draft'
        RETURNING *`,
        [
          applicantType,
          full_name, resolvedUniversityName, storedSchoolCollege, storedDepartment,
          phone_number, email_address, submission_date || new Date().toISOString().split('T')[0],
          storedYearOfStudy, project_title,
          short_summary, background_justification, general_objective, specific_objectives,
          normalizedApplicationArea, methodology, expected_output, timeline_workplan,
          budget_materials, true,
          ganttChartPath, ganttChartOriginalName,
          budgetTablePath, budgetTableOriginalName,
          draftId, userId
        ]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Application not found or cannot be resubmitted.' }
        });
      }

    } else {
      // One active application per innovator per window.
      const existingActive = await db.query(
        `SELECT id FROM innovation_applications
         WHERE user_id = $1 AND status NOT IN ('draft', 'rejected')
         LIMIT 1`,
        [userId]
      );
      if (existingActive.rows.length > 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'DUPLICATE_APPLICATION',
            message: 'You already have an active application. Only one application per window is allowed.'
          }
        });
      }

      result = await db.query(
        `INSERT INTO innovation_applications (
          user_id, applicant_type, full_name, university_name, school_college, department,
          phone_number, email_address, submission_date, year_of_study, project_title,
          short_summary, background_justification, general_objective, specific_objectives,
          application_area, methodology, expected_output, timeline_workplan,
          gantt_chart_path, gantt_chart_original_name,
          budget_materials, budget_table_path, budget_table_original_name,
          confirmation_checked, status, last_completed_step
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27)
        RETURNING *`,
        [
          userId, applicantType, full_name, resolvedUniversityName, storedSchoolCollege, storedDepartment,
          phone_number, email_address, submission_date || new Date().toISOString().split('T')[0],
          storedYearOfStudy, project_title,
          short_summary, background_justification, general_objective, specific_objectives,
          normalizedApplicationArea, methodology, expected_output, timeline_workplan,
          ganttChartPath, ganttChartOriginalName,
          budget_materials, budgetTablePath, budgetTableOriginalName,
          true, 'submitted', 6
        ]
      );
      
    }

    // Notify the innovator of submission
    await createNotificationInternal(
      userId, 'success',
      'Application Submitted',
      `Your application "${project_title}" has been submitted successfully and is now under review.`,
      '/dashboard/innovator'
    );

    // Assign mentors by application area
    const savedApp = result.rows[0];
    await autoAssignMentorsByArea(savedApp.id, savedApp.application_area, userId, project_title);

    // Auto-close window when max_projects is reached after this submission
    try {
      const activeWindow = await db.query(
        `SELECT id, max_projects FROM application_windows WHERE is_active = TRUE LIMIT 1`
      );
      if (activeWindow.rows.length > 0) {
        const win = activeWindow.rows[0];
        if (win.max_projects) {
          const countResult = await db.query(
            `SELECT COUNT(*) AS cnt FROM innovation_applications WHERE status != 'draft'`
          );
          if (parseInt(countResult.rows[0].cnt) >= win.max_projects) {
            const closed = await db.query(
              `UPDATE application_windows SET is_active = FALSE, updated_at = NOW()
               WHERE id = $1 AND is_active = TRUE RETURNING id`,
              [win.id]
            );
            if (closed.rows.length > 0) {
              const coordRow = await db.query(`SELECT id FROM users WHERE role = 'CRD' LIMIT 1`);
              if (coordRow.rows.length > 0) {
                await createNotificationInternal(
                  coordRow.rows[0].id, 'info',
                  'Application Window Auto-Closed',
                  `The application window has been automatically closed: the maximum of ${win.max_projects} project(s) has been reached.`,
                  '/dashboard/coordinator?tab=assignments'
                );
              }
            }
          }
        }
      }
    } catch (winErr) {
      console.error('Auto-close window check failed (non-fatal):', winErr);
    }

    res.status(201).json({
      success: true,
      message: 'Innovation application submitted successfully.',
      data: savedApp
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
      applicant_type,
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

    const storedApplicationArea = normalizeApplicationArea(application_area);

    const result = await db.query(
      `INSERT INTO innovation_applications (
        user_id, applicant_type, full_name, university_name, school_college, department,
        phone_number, email_address, submission_date, year_of_study, project_title,
        short_summary, background_justification, general_objective, specific_objectives,
        application_area, methodology, expected_output, timeline_workplan,
        gantt_chart_path, gantt_chart_original_name,
        budget_materials, budget_table_path, budget_table_original_name,
        confirmation_checked, status, last_completed_step
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27)
      RETURNING *`,
      [
        userId,
        applicant_type || null,
        full_name || null,
        (typeof university_name === 'string' && university_name.trim()) || DEFAULT_UNIVERSITY_NAME,
        school_college || null, department || null,
        phone_number || null, email_address || null,
        submission_date || new Date().toISOString().split('T')[0],
        year_of_study || null, project_title || null,
        short_summary || null, background_justification || null,
        general_objective || null, specific_objectives || null,
        storedApplicationArea, methodology || null,
        expected_output || null, timeline_workplan || null,
        ganttChartPath, ganttChartOriginalName,
        budget_materials || null, budgetTablePath, budgetTableOriginalName,
        false, 'draft', last_completed_step || 1
      ]
    );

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
      applicant_type,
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

    const storedApplicationArea = normalizeApplicationArea(application_area);

    const result = await db.query(
      `UPDATE innovation_applications SET
        applicant_type = COALESCE($1, applicant_type),
        full_name = $2,
        university_name = COALESCE($3, university_name),
        school_college = $4,
        department = $5,
        phone_number = $6,
        email_address = $7,
        submission_date = COALESCE($8, submission_date),
        year_of_study = $9,
        project_title = $10,
        short_summary = $11,
        background_justification = $12,
        general_objective = $13,
        specific_objectives = $14,
        application_area = $15,
        methodology = $16,
        expected_output = $17,
        timeline_workplan = $18,
        budget_materials = $19,
        last_completed_step = COALESCE($20, last_completed_step),
        gantt_chart_path = COALESCE($21, gantt_chart_path),
        gantt_chart_original_name = COALESCE($22, gantt_chart_original_name),
        budget_table_path = COALESCE($23, budget_table_path),
        budget_table_original_name = COALESCE($24, budget_table_original_name),
        updated_at = NOW()
      WHERE id = $25 AND user_id = $26 AND status = 'draft'
      RETURNING *`,
      [
        applicant_type || null,
        full_name || null,
        (typeof university_name === 'string' && university_name.trim()) || DEFAULT_UNIVERSITY_NAME,
        school_college || null, department || null,
        phone_number || null, email_address || null,
        submission_date || null,
        year_of_study || null, project_title || null,
        short_summary || null, background_justification || null,
        general_objective || null, specific_objectives || null,
        storedApplicationArea, methodology || null,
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
      `SELECT a.id, a.project_title, a.full_name, a.status, a.submission_date,
              a.created_at, a.updated_at, a.last_completed_step,
              a.resubmission_count, a.assigned_mentor_id,
              u.full_name AS assigned_mentor_name,
              s.id AS startup_id, s.name AS startup_name,
              s.pipeline_stage, s.pipeline_status,
              s.is_competition_winner
       FROM innovation_applications a
       LEFT JOIN users u ON a.assigned_mentor_id = u.id
       LEFT JOIN startups s ON s.application_id = a.id
       WHERE a.user_id = $1
       ORDER BY a.created_at DESC`,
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
        COUNT(*) FILTER (WHERE status = 'draft') as drafts
       FROM innovation_applications
       WHERE user_id = $1`,
      [userId]
    );

    // Get recent applications (including drafts so they appear on dashboard)
    const recentApps = await db.query(
      `SELECT id, project_title, full_name, status, submission_date, created_at, updated_at, last_completed_step
       FROM innovation_applications
       WHERE user_id = $1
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

    // Staff roles can view any application
    const adminRoles = ['MTR', 'CRD', 'ADV', 'UIL', 'VP', 'PRES'];
    
    let result;
    if (adminRoles.includes(userRole)) {
      result = await db.query(
        `SELECT a.*, u.full_name as applicant_name, u.email as applicant_email
         FROM innovation_applications a
         JOIN users u ON a.user_id = u.id
         WHERE a.id = $1 AND a.status != 'draft'`,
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
             a.resubmission_count,
             u.email as applicant_email,
             m.full_name AS assigned_mentor_name, a.assigned_mentor_id
      FROM innovation_applications a
      JOIN users u ON a.user_id = u.id
      LEFT JOIN users m ON a.assigned_mentor_id = m.id
      WHERE a.status != 'draft'
    `;
    const params = [];

    if (status) {
      params.push(status);
      query += ` AND a.status = $${params.length}`;
    }

    query += ` ORDER BY a.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const result = await db.query(query, params);

    // Get total count
    let countQuery = `SELECT COUNT(*) FROM innovation_applications WHERE status != 'draft'`;
    const countParams = [];
    if (status) {
      countParams.push(status);
      countQuery += ` AND status = $1`;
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
    let { status, reviewer_notes } = req.body;
    const reviewerId = req.user.id;

    const validStatuses = ['under_review', 'approved', 'rejected'];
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
    const notes = reviewer_notes ? ` Feedback: "${reviewer_notes}"` : '';
    const notifTypes = {
      under_review: { type: 'info',    title: 'Application Under Review', msg: `Your application "${app.project_title}" is now being reviewed.` },
      approved:     { type: 'success', title: 'Application Approved!',    msg: `Congratulations! Your application "${app.project_title}" has been approved.${notes}` },
      rejected:     { type: 'error',   title: 'Application Rejected',     msg: `Your application "${app.project_title}" was not approved.${notes}` },
    };

    const notif = notifTypes[status];
    if (notif) {
      await createNotificationInternal(
        app.user_id, notif.type, notif.title, notif.msg, notif.link || '/dashboard/innovator'
      );
    }

    // Auto-advance to prototype stage (Stage 2) when approved
    if (status === 'approved') {
      const existing = await db.query('SELECT id FROM startups WHERE application_id = $1', [id]);
      if (existing.rows.length === 0) {
        const inserted = await db.query(
          `INSERT INTO startups (user_id, application_id, name, founder_name, department, email, pipeline_stage, pipeline_status)
           VALUES ($1, $2, $3, $4, $5, $6, 2, 'prototyping') RETURNING *`,
          [app.user_id, id, app.project_title, app.full_name, app.department, app.email]
        );
        if (inserted.rows.length > 0) {
          await createNotificationInternal(
            app.user_id, 'success',
            'Advanced to Prototype Stage',
            `Your project "${app.project_title}" has been approved and automatically moved to the Prototype stage. Lab access and mentorship support are now available.`,
            '/dashboard/innovator'
          );
        }
      }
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

/**
 * Download an application attachment (gantt_chart or budget_table)
 * GET /api/v1/applications/:id/download/:fileType
 */
exports.downloadApplicationFile = async (req, res) => {
  try {
    const { id, fileType } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;
    const staffRoles = ['MTR', 'CRD', 'ADV', 'UIL', 'VP', 'PRES'];

    if (!['gantt_chart', 'budget_table'].includes(fileType)) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid file type. Must be gantt_chart or budget_table.' }
      });
    }

    const query = staffRoles.includes(userRole)
      ? `SELECT ${fileType}_path AS file_path, ${fileType}_original_name AS original_name FROM innovation_applications WHERE id = $1`
      : `SELECT ${fileType}_path AS file_path, ${fileType}_original_name AS original_name FROM innovation_applications WHERE id = $1 AND user_id = $2`;
    const params = staffRoles.includes(userRole) ? [id] : [id, userId];

    const result = await db.query(query, params);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Application not found.' }
      });
    }

    const { file_path, original_name } = result.rows[0];

    if (!file_path) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'File not attached to this application.' }
      });
    }

    const absPath = resolveUploadPath(file_path);
    if (!absPath || !fs.existsSync(absPath)) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'File not found on server.' }
      });
    }

    res.download(absPath, original_name || `${fileType}.pdf`);
  } catch (error) {
    console.error('Download application file error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to download file.' }
    });
  }
};


/**
 * Mentor dashboard stats
 * GET /api/v1/applications/mentor-stats
 */
exports.getMentorDashboardStats = async (req, res) => {
  try {
    const mentorId = req.user.id;

    const appStats = await db.query(`
      SELECT
        COUNT(*) FILTER (WHERE a.status = 'submitted')    AS pending,
        COUNT(*) FILTER (WHERE a.status = 'under_review') AS under_review,
        COUNT(*) FILTER (WHERE a.status = 'approved')     AS approved,
        COUNT(*) FILTER (WHERE a.status = 'rejected')     AS rejected
      FROM innovation_applications a
      JOIN mentor_assignments ma ON a.id = ma.application_id AND ma.is_active = TRUE
      WHERE ma.mentor_id = $1
    `, [mentorId]);

    const recentPending = await db.query(`
      SELECT a.id, a.project_title, a.full_name, a.department, a.university_name,
             a.status, a.submission_date, a.created_at, u.email AS applicant_email,
             COALESCE(a.resubmission_count, 0) AS resubmission_count,
             ma.assigned_at,
             ma.application_area
      FROM innovation_applications a
      JOIN users u ON a.user_id = u.id
      JOIN mentor_assignments ma ON a.id = ma.application_id AND ma.is_active = TRUE
      WHERE a.status = 'submitted' AND ma.mentor_id = $1
      ORDER BY ma.assigned_at DESC
      LIMIT 10
    `, [mentorId]);

    const recentReviewed = await db.query(`
      SELECT a.id, a.project_title, a.full_name, a.department, a.status,
             a.reviewed_at, a.reviewer_notes
      FROM innovation_applications a
      WHERE a.reviewed_by = $1
      ORDER BY a.reviewed_at DESC
      LIMIT 5
    `, [mentorId]);

    const notifCount = await db.query(
      'SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND is_read = FALSE',
      [mentorId]
    );

    const recentNotifs = await db.query(`
      SELECT id, type, title, message, link, is_read, created_at
      FROM notifications
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 4
    `, [mentorId]);

    res.json({
      success: true,
      data: {
        stats: appStats.rows[0],
        recent_pending: recentPending.rows,
        recent_reviewed: recentReviewed.rows,
        notifications: {
          unread_count: parseInt(notifCount.rows[0].count),
          recent: recentNotifs.rows
        }
      }
    });
  } catch (error) {
    console.error('Mentor dashboard stats error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch mentor stats.' }
    });
  }
};
