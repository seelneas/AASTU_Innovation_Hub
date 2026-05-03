const db = require('../config/db');
const { generateAssessment } = require('../services/aiAssessmentService');
const { createNotificationInternal } = require('./notificationController');

/**
 * Run the AI Assessment Agent on a specific application
 * POST /api/v1/evaluations/:applicationId/ai-assess
 */
exports.runAIAssessment = async (req, res) => {
  try {
    const { applicationId } = req.params;
    
    // Fetch the application
    const appResult = await db.query(
      `SELECT * FROM innovation_applications WHERE id = $1`,
      [applicationId]
    );

    if (appResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Application not found.' }
      });
    }

    const application = appResult.rows[0];

    // Run AI Agent
    const assessment = await generateAssessment(application);

    res.json({
      success: true,
      data: assessment
    });
  } catch (error) {
    console.error('Run AI Assessment Error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to run AI assessment.' }
    });
  }
};

/**
 * Submit an evaluation for an application
 * POST /api/v1/evaluations/:applicationId
 */
exports.submitEvaluation = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const evaluatorId = req.user.id;
    
    const {
      novelty_score,
      feasibility_score,
      market_potential_score,
      team_capability_score,
      evaluator_feedback,
      ai_score,
      ai_feedback,
      ai_raw_response,
      decision
    } = req.body;

    const validDecisions = ['approved', 'rejected', 'revision_requested'];
    if (!validDecisions.includes(decision)) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid decision.' }
      });
    }

    // Begin Transaction
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');

      // Check if application exists
      const appCheck = await client.query('SELECT * FROM innovation_applications WHERE id = $1', [applicationId]);
      if (appCheck.rows.length === 0) {
        throw new Error('Application not found');
      }
      const application = appCheck.rows[0];

      // Insert Evaluation
      await client.query(
        `INSERT INTO evaluations (
          application_id, evaluator_id, novelty_score, feasibility_score,
          market_potential_score, team_capability_score, evaluator_feedback,
          ai_score, ai_feedback, ai_raw_response, decision
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          applicationId, evaluatorId, novelty_score, feasibility_score,
          market_potential_score, team_capability_score, evaluator_feedback,
          ai_score, ai_feedback, ai_raw_response || null, decision
        ]
      );

      // Update Application Status
      await client.query(
        `UPDATE innovation_applications 
         SET status = $1, reviewer_notes = $2, reviewed_by = $3, reviewed_at = NOW(), updated_at = NOW()
         WHERE id = $4`,
        [decision, evaluator_feedback, evaluatorId, applicationId]
      );

      // If approved, create a new Project in Stage 2 (Prototyping)
      if (decision === 'approved') {
        // Check if project already exists
        const projCheck = await client.query('SELECT id FROM projects WHERE application_id = $1', [applicationId]);
        if (projCheck.rows.length === 0) {
          await client.query(
            `INSERT INTO projects (application_id, student_id, mentor_id, current_stage, status, project_title, short_summary)
             VALUES ($1, $2, $3, 2, 'active', $4, $5)`,
            [applicationId, application.user_id, evaluatorId, application.project_title, application.short_summary]
          );
        }
      }

      await client.query('COMMIT');

      // Send Notification to Student
      const notifTypes = {
        approved: { type: 'success', title: 'Application Approved!', msg: `Your application "${application.project_title}" has been approved. You are now in Stage 2: Prototyping.` },
        rejected: { type: 'error', title: 'Application Rejected', msg: `Your application "${application.project_title}" was rejected. Check the feedback.` },
        revision_requested: { type: 'warning', title: 'Revision Requested', msg: `Your application "${application.project_title}" requires revisions.` }
      };

      await createNotificationInternal(
        application.user_id, notifTypes[decision].type, notifTypes[decision].title, notifTypes[decision].msg, '/dashboard/innovator'
      );

      res.status(201).json({
        success: true,
        message: `Evaluation submitted. Application is now ${decision}.`
      });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Submit Evaluation Error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to submit evaluation.' }
    });
  }
};
