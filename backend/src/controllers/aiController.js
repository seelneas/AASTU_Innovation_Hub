const db = require('../config/db');
const { formatApplicationAreaForDisplay } = require('../utils/applicationAreaStorage');
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

/**
 * Generic proxy helper — forwards body to FastAPI and returns the result.
 */
const proxyToAI = async (path, body) => {
  const response = await fetch(`${AI_SERVICE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ detail: 'AI service error' }));
    const error = new Error(err.detail || 'AI service returned an error');
    error.status = response.status;
    throw error;
  }

  return response.json();
};

async function getApplicationForMentorAudit(applicationId, mentorId) {
  const appResult = await db.query(
    `SELECT id, project_title, short_summary, background_justification,
            general_objective, specific_objectives, application_area,
            methodology, expected_output, timeline_workplan, budget_materials,
            department, assigned_mentor_id, status
     FROM innovation_applications
     WHERE id = $1 AND status != 'draft'`,
    [applicationId]
  );

  if (appResult.rows.length === 0) {
    const err = new Error('Application not found.');
    err.status = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  const app = appResult.rows[0];
  if (app.assigned_mentor_id !== mentorId) {
    const err = new Error('You are not assigned to review this application.');
    err.status = 403;
    err.code = 'FORBIDDEN';
    throw err;
  }

  return app;
}

function buildAuditPayload(app) {
  return {
    project_title: app.project_title,
    short_summary: app.short_summary,
    background_justification: app.background_justification || null,
    general_objective: app.general_objective || null,
    specific_objectives: app.specific_objectives || null,
    application_area: formatApplicationAreaForDisplay(app.application_area) || null,
    methodology: app.methodology || null,
    expected_output: app.expected_output || null,
    timeline_workplan: app.timeline_workplan || null,
    budget_materials: app.budget_materials || null,
    department: app.department || null,
  };
}

/**
 * GET /api/v1/ai/audit/:applicationId
 * Roles: mentor (MTR) — returns saved audit if any
 */
exports.getSavedAudit = async (req, res) => {
  try {
    const { applicationId } = req.params;
    await getApplicationForMentorAudit(applicationId, req.user.id);

    const saved = await db.query(
      `SELECT report, created_at, updated_at
       FROM application_ai_audits
       WHERE application_id = $1`,
      [applicationId]
    );

    if (saved.rows.length === 0) {
      return res.json({ success: true, data: { audit: null, assessed_at: null } });
    }

    const row = saved.rows[0];
    res.json({
      success: true,
      data: {
        audit: row.report,
        assessed_at: row.updated_at,
        created_at: row.created_at,
      },
    });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({
        success: false,
        error: { code: err.code || 'ERROR', message: err.message },
      });
    }
    console.error('AI getSavedAudit error:', err.message);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to load saved audit.' },
    });
  }
};

/**
 * POST /api/v1/ai/audit
 * Roles: mentor (MTR)
 * Body: { application_id: string }
 */
exports.runAudit = async (req, res) => {
  try {
    const { application_id: applicationId } = req.body;
    if (!applicationId) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'application_id is required.' },
      });
    }

    const app = await getApplicationForMentorAudit(applicationId, req.user.id);

    if (!app.project_title?.trim() || !app.short_summary?.trim()) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Application is missing required proposal fields.' },
      });
    }

    const data = await proxyToAI('/audit/run', buildAuditPayload(app));

    const upsert = await db.query(
      `INSERT INTO application_ai_audits (application_id, mentor_id, report, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (application_id) DO UPDATE SET
         mentor_id = EXCLUDED.mentor_id,
         report = EXCLUDED.report,
         updated_at = NOW()
       RETURNING updated_at`,
      [applicationId, req.user.id, JSON.stringify(data)]
    );

    res.json({
      success: true,
      data: {
        ...data,
        assessed_at: upsert.rows[0].updated_at,
      },
    });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({
        success: false,
        error: { code: err.code || 'ERROR', message: err.message },
      });
    }
    console.error('AI runAudit error:', err.message);
    res.status(err.status || 503).json({
      success: false,
      error: { code: 'AI_SERVICE_ERROR', message: err.message || 'AI service unavailable.' },
    });
  }
};
