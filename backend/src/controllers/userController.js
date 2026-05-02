const db = require('../config/db');

exports.getMe = async (req, res, next) => {
  try {
    const result = await db.query(
      'SELECT id, email, full_name, role, is_verified, college, department, phone, created_at FROM users WHERE id = $1',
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
