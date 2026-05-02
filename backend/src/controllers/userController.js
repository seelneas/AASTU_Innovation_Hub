const db = require('../config/db');

exports.getMe = async (req, res, next) => {
  try {
    const result = await db.query(
      'SELECT id, email, full_name, role, is_verified, must_change_password, college, department, phone, created_at FROM users WHERE id = $1',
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
  const { full_name, phone } = req.body;
  try {
    const result = await db.query(
      'UPDATE users SET full_name = COALESCE($1, full_name), phone = COALESCE($2, phone), updated_at = NOW() WHERE id = $3 RETURNING id, full_name, email, role, phone',
      [full_name, phone, req.user.user_id]
    );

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
  const { full_name, email, role, college, department, phone, password } = req.body;
  const bcrypt = require('bcrypt');

  try {
    // Check if user already exists
    const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'AUTH_001', message: 'Email already registered' }
      });
    }

    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 10;
    const password_hash = await bcrypt.hash(password || 'AASTU_Temporary_123!', saltRounds);

    const result = await db.query(
      `INSERT INTO users (full_name, email, role, college, department, phone, password_hash, is_verified, must_change_password) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, true, true) 
       RETURNING id, full_name, email, role, must_change_password`,
      [full_name, email, role, college || 'ADMIN', department, phone, password_hash]
    );


    res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: result.rows[0]
    });
  } catch (err) {
    next(err);
  }
};

exports.getAllUsers = async (req, res, next) => {
  try {
    const result = await db.query(
      'SELECT id, full_name, email, role, college, department, phone, is_active, last_login_at FROM users ORDER BY created_at DESC'
    );
    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (err) {
    next(err);
  }
};

