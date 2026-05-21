const db = require('../config/db');
const { formatApplicationAreaForDisplay } = require('../utils/applicationAreaStorage');
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

const PIPELINE_STAGE_LABELS = {
  2: 'Prototyping',
  3: 'Competition readiness',
  4: 'Incubation',
  5: 'Graduated',
};

/** Where innovators find features in the web app (left sidebar unless noted) */
const INNOVATOR_PLATFORM_NAV = [
  { label: 'Dashboard', path: '/dashboard/innovator', description: 'Overview, stats, application status' },
  { label: 'Apply', path: '/dashboard/innovator/apply', description: 'Submit or edit innovation application when window is open' },
  { label: 'My Startup', path: '/dashboard/innovator?tab=startup', description: 'Startup profile, pipeline stage, mentor' },
  { label: 'Competitions', path: '/dashboard/innovator?tab=competitions', description: 'Competitions (visible from prototyping stage onward)' },
  { label: 'Incubation', path: '/dashboard/innovator?tab=incubation', description: 'Incubation documents and agreements' },
  { label: 'Advisors', path: '/dashboard/innovator/advisors', description: 'Browse and connect with advisors' },
  { label: 'Events', path: '/dashboard/innovator?tab=events', description: 'Events, RSVP, attendance' },
  { label: 'Resources', path: '/dashboard/innovator?tab=resources', description: 'Resource requests (equipment, space, etc.)' },
  { label: 'Notifications', path: '/notifications', description: 'Bell icon in top bar — mentor/coordinator alerts' },
  { label: 'Profile', path: '/profile', description: 'Top-right avatar — name, phone' },
  { label: 'Settings', path: '/settings', description: 'Appearance (light/dark theme), notifications, password' },
  { label: 'Innovation Guide chat', path: null, description: 'Rightmost header button — this AI assistant' },
  { label: 'Welcome walkthrough', path: '/dashboard/innovator/welcome', description: 'Program intro for new users' },
  { label: 'Innovator Guide (help page)', path: '/guide/innovator', description: 'Written step-by-step guide' },
];

const PLATFORM_FEATURES = [
  {
    feature: 'Light / dark / system theme',
    path: '/settings',
    how_to: 'Settings → Appearance tab → Light, Dark, or System Default',
  },
  {
    feature: 'Notification preferences',
    path: '/settings',
    how_to: 'Settings → Notifications tab',
  },
  {
    feature: 'Change password',
    path: '/settings',
    how_to: 'Settings → Password tab',
  },
  {
    feature: 'Edit profile (name, phone)',
    path: '/profile',
    how_to: 'Top-right avatar → Profile',
  },
];

const MAX_CONTEXT_FIELD_LEN = 2500;

function truncateField(value) {
  if (value == null) return null;
  const s = String(value).trim();
  if (!s) return null;
  return s.length > MAX_CONTEXT_FIELD_LEN ? `${s.slice(0, MAX_CONTEXT_FIELD_LEN)}…` : s;
}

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

async function getApplicationWindowSummary() {
  const windowResult = await db.query(
    `SELECT open_date, close_date, is_active, max_projects
     FROM application_windows
     WHERE is_active = TRUE
     ORDER BY created_at DESC
     LIMIT 1`
  );

  if (windowResult.rows.length === 0) {
    return { open: false, reason: 'No application window is currently active.' };
  }

  const win = windowResult.rows[0];
  const now = new Date();
  if (now < new Date(win.open_date)) {
    return { open: false, reason: 'The application window has not opened yet.', opens_at: win.open_date };
  }
  if (win.close_date && now > new Date(win.close_date)) {
    return { open: false, reason: 'The application window has closed.', closed_at: win.close_date };
  }
  return {
    open: true,
    opens_at: win.open_date,
    closes_at: win.close_date,
    max_projects: win.max_projects,
  };
}

async function buildInnovatorGuideContext(userId) {
  const userRes = await db.query(
    `SELECT full_name, email, college, department, role
     FROM users WHERE id = $1`,
    [userId]
  );
  const user = userRes.rows[0] || {};

  const appsRes = await db.query(
    `SELECT a.id, a.applicant_type, a.project_title, a.status, a.submission_date,
            a.last_completed_step, a.resubmission_count, a.reviewer_notes, a.reviewed_at,
            a.short_summary, a.background_justification, a.general_objective,
            a.specific_objectives, a.application_area, a.methodology, a.expected_output,
            a.timeline_workplan, a.budget_materials, a.department, a.school_college,
            a.year_of_study, a.updated_at,
            s.pipeline_stage, s.pipeline_status, s.name AS startup_name,
            m.full_name AS assigned_mentor_name
     FROM innovation_applications a
     LEFT JOIN startups s ON s.application_id = a.id
     LEFT JOIN users m ON a.assigned_mentor_id = m.id
     WHERE a.user_id = $1
     ORDER BY a.updated_at DESC`,
    [userId]
  );

  const applications = appsRes.rows.map((row) => ({
    id: row.id,
    applicant_type: row.applicant_type,
    project_title: row.project_title,
    status: row.status,
    submission_date: row.submission_date,
    last_completed_step: row.last_completed_step,
    resubmission_count: row.resubmission_count,
    reviewer_notes: truncateField(row.reviewer_notes),
    reviewed_at: row.reviewed_at,
    assigned_mentor_name: row.assigned_mentor_name,
    department: row.department,
    school_college: row.school_college,
    year_of_study: row.year_of_study,
    application_area: formatApplicationAreaForDisplay(row.application_area),
    short_summary: truncateField(row.short_summary),
    background_justification: truncateField(row.background_justification),
    general_objective: truncateField(row.general_objective),
    specific_objectives: truncateField(row.specific_objectives),
    methodology: truncateField(row.methodology),
    expected_output: truncateField(row.expected_output),
    timeline_workplan: truncateField(row.timeline_workplan),
    budget_materials: truncateField(row.budget_materials),
    startup_name: row.startup_name,
    pipeline_stage: row.pipeline_stage,
    pipeline_stage_label: row.pipeline_stage
      ? PIPELINE_STAGE_LABELS[row.pipeline_stage] || `Stage ${row.pipeline_stage}`
      : null,
    pipeline_status: row.pipeline_status,
  }));

  const primary = applications[0] || null;
  const window = await getApplicationWindowSummary();

  return {
    innovator: {
      name: user.full_name,
      email: user.email,
      college: user.college,
      department: user.department,
    },
    platform_navigation: INNOVATOR_PLATFORM_NAV,
    platform_features: PLATFORM_FEATURES,
    application_window: window,
    applications,
    primary_application: primary,
    summary: {
      total_applications: applications.length,
      has_draft: applications.some((a) => a.status === 'draft'),
      has_revision_requested: applications.some((a) => a.status === 'revision_requested'),
      has_active_submission: applications.some((a) =>
        ['submitted', 'under_review', 'approved'].includes(a.status)
      ),
      active_startup: applications.find((a) => a.pipeline_stage != null) || null,
    },
  };
}

/**
 * POST /api/v1/ai/guide/chat
 * Roles: innovator (STU)
 * Body: { message: string, history?: { role, content }[] }
 */
exports.guideChat = async (req, res) => {
  try {
    const { message, history = [] } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'message is required.' },
      });
    }

    const safeHistory = Array.isArray(history)
      ? history
          .filter((m) => m && ['user', 'assistant'].includes(m.role) && m.content)
          .slice(-12)
          .map((m) => ({
            role: m.role,
            content: String(m.content).slice(0, 4000),
          }))
      : [];

    const innovatorContext = await buildInnovatorGuideContext(req.user.id);

    const data = await proxyToAI('/guide/chat', {
      message: String(message).trim().slice(0, 2000),
      history: safeHistory,
      innovator_context: innovatorContext,
    });

    res.json({ success: true, data: { reply: data.reply } });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({
        success: false,
        error: { code: err.code || 'ERROR', message: err.message },
      });
    }
    console.error('AI guideChat error:', err.message);
    res.status(err.status || 503).json({
      success: false,
      error: { code: 'AI_SERVICE_ERROR', message: err.message || 'AI guide unavailable.' },
    });
  }
};
