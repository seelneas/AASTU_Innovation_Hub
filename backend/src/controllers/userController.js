const db = require('../config/db');
const { createNotificationInternal } = require('./notificationController');
const { sendStaffWelcome } = require('../services/emailService');

exports.getMe = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT id, email, full_name, role, is_verified, must_change_password,
              college, department, phone, created_at,
              (password_hash IS NOT NULL) AS has_password
       FROM users WHERE id = $1`,
      [req.user.user_id]
    );


    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'AUTH_007', message: 'User not found' }
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (err) {
    next(err);
  }
};

exports.updateMe = async (req, res, next) => {
  const { full_name, phone, college, department } = req.body;
  try {
    const roleResult = await db.query('SELECT role FROM users WHERE id = $1', [req.user.user_id]);
    if (roleResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'AUTH_007', message: 'User not found' }
      });
    }
    const role = roleResult.rows[0].role;
    const isInnovator = role === 'STU';

    const result = await db.query(
      `UPDATE users SET
        full_name = COALESCE($1, full_name),
        phone = COALESCE($2, phone),
        college = CASE WHEN $6 THEN COALESCE($3, college) ELSE college END,
        department = CASE WHEN $6 THEN COALESCE($4, department) ELSE department END,
        updated_at = NOW()
       WHERE id = $5
       RETURNING id, full_name, email, role, phone, college, department, is_verified, must_change_password`,
      [
        full_name ?? null,
        phone ?? null,
        isInnovator ? (college ?? null) : null,
        isInnovator ? (department ?? null) : null,
        req.user.user_id,
        isInnovator
      ]
    );

    if (isInnovator) {
      const phoneVal = phone != null && String(phone).trim() !== '' ? String(phone).trim() : null;
      const collegeVal = college != null && String(college).trim() !== '' ? String(college).trim() : null;
      const deptVal = department != null && String(department).trim() !== '' ? String(department).trim() : null;

      await db.query(
        `UPDATE innovation_applications SET
          phone_number = COALESCE($1, phone_number),
          school_college = COALESCE($2, school_college),
          department = COALESCE($3, department),
          updated_at = NOW()
         WHERE user_id = $4 AND status IN ('draft', 'revision_requested')`,
        [phoneVal, collegeVal, deptVal, req.user.user_id]
      );
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: result.rows[0]
    });
  } catch (err) {
    next(err);
  }
};

exports.createUser = async (req, res, next) => {
  const { full_name, email, role, college, department, phone } = req.body;
  const bcrypt = require('bcrypt');
  const crypto = require('crypto');

  const COORDINATOR_CREATABLE_ROLES = ['MTR', 'ADV', 'UIL', 'VP', 'PRES'];

  if (!full_name || !email || !role) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_001', message: 'full_name, email, and role are required.' }
    });
  }

  if (!COORDINATOR_CREATABLE_ROLES.includes(role)) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_002', message: `Role must be one of: ${COORDINATOR_CREATABLE_ROLES.join(', ')}. Innovators (STU) self-register.` }
    });
  }

  try {
    const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'AUTH_001', message: 'Email already registered.' }
      });
    }

    const tempPassword = crypto.randomBytes(8).toString('base64').slice(0, 12) + '!1';
    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 10;
    const password_hash = await bcrypt.hash(tempPassword, saltRounds);

    await db.query('BEGIN');

    const result = await db.query(
      `INSERT INTO users (full_name, email, role, college, department, phone, password_hash, is_verified, must_change_password, invited_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, true, true, $8)
       RETURNING id, full_name, email, role, must_change_password`,
      [full_name, email, role, college || 'AASTU', department, phone, password_hash, req.user.user_id]
    );

    await sendStaffWelcome(email, full_name, role, tempPassword);

    await db.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Account created. Login credentials have been sent to the user\'s email.',
      data: result.rows[0]
    });
  } catch (err) {
    try { await db.query('ROLLBACK'); } catch { /* ignore */ }
    next(err);
  }
};

exports.getAllUsers = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT id, full_name, email, role, college, department, phone,
              is_active, is_verified, must_change_password, last_login_at
       FROM users ORDER BY created_at DESC`
    );
    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (err) {
    next(err);
  }
};

exports.changeUserRole = async (req, res, next) => {
  const { id } = req.params;
  const { role } = req.body;

  const VALID_ROLES = ['STU', 'MTR', 'CRD', 'ADV', 'UIL', 'VP', 'PRES'];
  if (!role || !VALID_ROLES.includes(role)) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_001', message: `Invalid role. Must be one of: ${VALID_ROLES.join(', ')}` }
    });
  }

  // Coordinator cannot change their own role (prevents accidental self-lockout)
  if (id === req.user.id) {
    return res.status(403).json({
      success: false,
      error: { code: 'AUTH_012', message: 'You cannot change your own role.' }
    });
  }

  try {
    const existing = await db.query('SELECT id, role, full_name FROM users WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
    }

    const oldRole = existing.rows[0].role;
    if (oldRole === role) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_002', message: 'User already has this role.' }
      });
    }

    const result = await db.query(
      'UPDATE users SET role = $1, updated_at = NOW() WHERE id = $2 RETURNING id, full_name, email, role',
      [role, id]
    );

    // Write audit log
    await db.query(
      `INSERT INTO audit_logs (actor_id, action, target_user_id, old_value, new_value, ip_address)
       VALUES ($1, 'role_change', $2, $3, $4, $5)`,
      [
        req.user.id,
        id,
        JSON.stringify({ role: oldRole }),
        JSON.stringify({ role }),
        req.ip
      ]
    );

    // Revoke all active tokens for the affected user so their new role takes effect on next login
    const { revokeAllUserTokens } = require('../services/tokenBlacklist');
    await revokeAllUserTokens(id);

    res.status(200).json({
      success: true,
      message: `Role updated from ${oldRole} to ${role}. User will see their new role on next login.`,
      data: result.rows[0]
    });
  } catch (err) {
    next(err);
  }
};

exports.getAuditLogs = async (req, res, next) => {
  const { page = 1, limit = 50, action, target_user_id } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    const conditions = [];
    const values = [];

    if (action) {
      conditions.push(`al.action = $${values.length + 1}`);
      values.push(action);
    }
    if (target_user_id) {
      conditions.push(`al.target_user_id = $${values.length + 1}`);
      values.push(target_user_id);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    values.push(parseInt(limit), offset);

    const result = await db.query(
      `SELECT
         al.id, al.action, al.old_value, al.new_value, al.ip_address, al.created_at,
         actor.full_name  AS actor_name,  actor.email  AS actor_email,
         target.full_name AS target_name, target.email AS target_email
       FROM audit_logs al
       JOIN users actor ON actor.id = al.actor_id
       LEFT JOIN users target ON target.id = al.target_user_id
       ${where}
       ORDER BY al.created_at DESC
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values
    );

    const countResult = await db.query(
      `SELECT COUNT(*) FROM audit_logs al ${where}`,
      values.slice(0, -2)
    );

    res.status(200).json({
      success: true,
      data: result.rows,
      meta: {
        total: parseInt(countResult.rows[0].count),
        page: parseInt(page),
        limit: parseInt(limit)
      }
    });
  } catch (err) {
    next(err);
  }
};

exports.updateUser = async (req, res, next) => {
  const { id } = req.params;
  const { full_name, role, college, department, phone, is_active, reset_password, password } = req.body;

  try {
    const existing = await db.query('SELECT id FROM users WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
    }

    let passwordClause = '';
    const values = [full_name, role, college, department, phone, is_active, id];

    if (reset_password) {
      const bcrypt = require('bcrypt');
      const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 10;
      const hash = await bcrypt.hash(password || 'AASTU_Temporary_123!', saltRounds);
      passwordClause = ', password_hash = $8, must_change_password = true';
      values.push(hash);
    }

    const result = await db.query(
      `UPDATE users
       SET full_name = COALESCE($1, full_name),
           role = COALESCE($2, role),
           college = COALESCE($3, college),
           department = COALESCE($4, department),
           phone = COALESCE($5, phone),
           is_active = COALESCE($6, is_active),
           updated_at = NOW()
           ${passwordClause}
       WHERE id = $7
       RETURNING id, full_name, email, role, college, department, phone, is_active, is_verified, must_change_password, last_login_at`,
      values
    );

    res.status(200).json({ success: true, message: 'User updated successfully', data: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/competitions
 * Returns upcoming/active competitions for innovators, with registration status for their startup.
 */
exports.getOpenCompetitions = async (req, res) => {
  try {
    const userId = req.user.id;

    // Resolve the innovator's startup (must be approved, stage >= 2)
    const startupRes = await db.query(
      `SELECT id, pipeline_stage FROM startups WHERE user_id = $1 AND pipeline_stage >= 2 LIMIT 1`,
      [userId]
    );
    const startup = startupRes.rows[0] || null;

    const result = await db.query(`
      SELECT
        c.id, c.name, c.description, c.date, c.max_winners, c.grant_limit,
        c.status, c.winners_selected,
        COUNT(cp.id)::int AS participant_count
      FROM competitions c
      LEFT JOIN competition_participants cp ON cp.competition_id = c.id
      WHERE c.status IN ('upcoming', 'active')
      GROUP BY c.id
      ORDER BY c.date ASC
    `);

    // Check which competitions this startup is already registered for
    let registeredIds = new Set();
    let winnerIds = new Set();
    if (startup) {
      const regRes = await db.query(
        `SELECT competition_id, is_winner FROM competition_participants WHERE startup_id = $1`,
        [startup.id]
      );
      regRes.rows.forEach(r => {
        registeredIds.add(r.competition_id);
        if (r.is_winner) winnerIds.add(r.competition_id);
      });
    }

    // Compute eligibility from prototyping evaluation cycles
    let eligible = true;
    let eligibilityDetails = []; // [{ cycle_label, avg_score, passing_mark, passed }]
    if (startup) {
      const cycleCountRes = await db.query(
        `SELECT COUNT(*) AS cnt FROM evaluation_cycles WHERE phase = 'prototyping'`
      );
      if (parseInt(cycleCountRes.rows[0].cnt) > 0) {
        const eligRes = await db.query(`
          SELECT
            ec.label,
            ec.passing_mark,
            ROUND(AVG(ra.weighted_score)::NUMERIC, 2) AS avg_score
          FROM evaluation_cycles ec
          JOIN evaluation_periods ep ON ep.cycle_id = ec.id
          LEFT JOIN rubric_assessments ra ON ra.evaluation_period_id = ep.id AND ra.startup_id = $1
          WHERE ec.phase = 'prototyping'
          GROUP BY ec.id, ec.label, ec.passing_mark
          ORDER BY ec.start_date ASC
        `, [startup.id]);

        for (const row of eligRes.rows) {
          const avg = row.avg_score !== null ? parseFloat(row.avg_score) : null;
          const passing = parseFloat(row.passing_mark);
          const passed = avg !== null && avg >= passing;
          if (!passed) eligible = false;
          eligibilityDetails.push({ cycle_label: row.label, avg_score: avg, passing_mark: passing, passed });
        }
      }
    }

    const data = result.rows.map(c => ({
      ...c,
      is_registered: registeredIds.has(c.id),
      is_winner: winnerIds.has(c.id),
      can_register: !!startup,
    }));

    res.json({ success: true, data, startup_id: startup?.id || null, eligible, eligibility_details: eligibilityDetails });
  } catch (err) {
    console.error('Get open competitions error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch competitions.' } });
  }
};

/**
 * POST /api/v1/competitions/:id/register
 * Innovator self-registers their startup for a competition.
 */
exports.registerForCompetition = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id: competitionId } = req.params;

    const startupRes = await db.query(
      `SELECT id, name FROM startups WHERE user_id = $1 AND pipeline_stage >= 2 LIMIT 1`,
      [userId]
    );
    if (startupRes.rows.length === 0) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You must have an approved startup to register for competitions.' } });
    }
    const startup = startupRes.rows[0];

    const compRes = await db.query(`SELECT * FROM competitions WHERE id = $1`, [competitionId]);
    if (compRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Competition not found.' } });
    }
    if (compRes.rows[0].status === 'completed') {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'This competition is already completed.' } });
    }

    // Eligibility check: startup must have met the passing mark in all completed prototyping cycles.
    // Skip the gate only when no prototyping cycles exist yet (same policy as coordinator addParticipant).
    const cycleCountRes = await db.query(
      `SELECT COUNT(*) AS cnt FROM evaluation_cycles WHERE phase = 'prototyping'`
    );
    if (parseInt(cycleCountRes.rows[0].cnt) > 0) {
      const eligRes = await db.query(`
        SELECT
          ec.id,
          ec.passing_mark,
          ROUND(AVG(ra.weighted_score)::NUMERIC, 2) AS avg_score
        FROM evaluation_cycles ec
        JOIN evaluation_periods ep ON ep.cycle_id = ec.id
        LEFT JOIN rubric_assessments ra ON ra.evaluation_period_id = ep.id AND ra.startup_id = $1
        WHERE ec.phase = 'prototyping'
        GROUP BY ec.id, ec.passing_mark
      `, [startup.id]);

      for (const row of eligRes.rows) {
        const avg = row.avg_score !== null ? parseFloat(row.avg_score) : null;
        const passing = parseFloat(row.passing_mark);
        if (avg === null || avg < passing) {
          return res.status(403).json({
            success: false,
            error: {
              code: 'NOT_ELIGIBLE',
              message: `Your startup has not met the minimum qualifying score (${passing}) for the prototyping evaluation cycle. Your current average is ${avg !== null ? avg : 'N/A'}.`,
            },
          });
        }
      }
    }

    await db.query(
      `INSERT INTO competition_participants (competition_id, startup_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [competitionId, startup.id]
    );

    // Auto-advance to Stage 3 (Competition) on self-registration
    const advanced = await db.query(
      `UPDATE startups SET pipeline_stage = 3, pipeline_status = 'competition_ready', updated_at = NOW()
       WHERE id = $1 AND pipeline_stage < 3 RETURNING id`,
      [startup.id]
    );
    if (advanced.rows.length > 0) {
      await createNotificationInternal(
        userId, 'success',
        'Registered for Competition — Stage 3!',
        `Your startup "${startup.name}" has been registered for "${compRes.rows[0].name}" and advanced to Stage 3: Competition.`,
        '/dashboard/innovator'
      );
    }

    res.json({ success: true, message: 'Successfully registered for the competition.' });
  } catch (err) {
    console.error('Register for competition error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to register.' } });
  }
};

/**
 * DELETE /api/v1/competitions/:id/register
 * Innovator withdraws their startup from a competition (only before winners selected).
 */
exports.unregisterFromCompetition = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id: competitionId } = req.params;

    const startupRes = await db.query(
      `SELECT id FROM startups WHERE user_id = $1 LIMIT 1`,
      [userId]
    );
    if (startupRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Startup not found.' } });
    }

    const compRes = await db.query(`SELECT winners_selected FROM competitions WHERE id = $1`, [competitionId]);
    if (compRes.rows[0]?.winners_selected) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Cannot withdraw after winners have been selected.' } });
    }

    await db.query(
      `DELETE FROM competition_participants WHERE competition_id = $1 AND startup_id = $2`,
      [competitionId, startupRes.rows[0].id]
    );

    res.json({ success: true, message: 'Successfully withdrew from the competition.' });
  } catch (err) {
    console.error('Unregister from competition error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to withdraw.' } });
  }
};

