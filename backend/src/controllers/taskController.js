const db = require('../config/db');
const { createNotificationInternal } = require('./notificationController');

exports.getTasks = async (req, res) => {
  try {
    const { startup_id } = req.query;
    if (!startup_id) {
      return res.status(400).json({ success: false, error: { message: 'startup_id is required' } });
    }

    const result = await db.query(
      `SELECT st.*, u.full_name as creator_name, u.role as creator_role
       FROM startup_tasks st
       JOIN users u ON u.id = st.creator_id
       WHERE st.startup_id = $1
       ORDER BY st.deadline ASC NULLS LAST, st.created_at DESC`,
      [startup_id]
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get tasks error:', err);
    res.status(500).json({ success: false, error: { message: 'Failed to fetch tasks.' } });
  }
};

exports.createTask = async (req, res) => {
  try {
    const { startup_id, title, description, deadline } = req.body;
    if (!startup_id || !title) {
      return res.status(400).json({ success: false, error: { message: 'startup_id and title are required' } });
    }

    const result = await db.query(
      `INSERT INTO startup_tasks (startup_id, creator_id, title, description, deadline)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [startup_id, req.user.id, title, description || null, deadline || null]
    );

    const task = result.rows[0];

    // Fetch creator details to return a fully populated object
    const creatorRes = await db.query(`SELECT full_name, role FROM users WHERE id = $1`, [req.user.id]);
    const creator = creatorRes.rows[0];

    // Notification logic
    // If creator is ADV, notify STU. If creator is STU, notify ADV.
    try {
      const startupRes = await db.query(`SELECT user_id, advisor_id, name FROM startups WHERE id = $1`, [startup_id]);
      if (startupRes.rows.length > 0) {
        const innovatorId = startupRes.rows[0].user_id;
        const advId = startupRes.rows[0].advisor_id;
        const projectTitle = startupRes.rows[0].name;

        if (req.user.role === 'ADV') {
          // Notify innovator
          await createNotificationInternal(innovatorId, 'info', 'New Task Assigned', `Your advisor assigned a new task: ${title}`, `/dashboard/innovator?tab=incubation&subtab=tasks`);
        } else if (req.user.role === 'STU') {
          // Notify advisor
          if (advId) {
            await createNotificationInternal(advId, 'info', 'New Task Created', `Startup ${projectTitle} created a new task: ${title}`, `/dashboard/advisor?tab=startups&startup=${startup_id}&subtab=tasks`);
          }
        }
      }
    } catch (notifErr) {
      console.error('Task notification error:', notifErr);
    }

    res.json({ success: true, data: { ...task, creator_name: creator.full_name, creator_role: creator.role } });
  } catch (err) {
    console.error('Create task error:', err);
    res.status(500).json({ success: false, error: { message: 'Failed to create task.' } });
  }
};

exports.updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, deadline } = req.body;

    const result = await db.query(
      `UPDATE startup_tasks
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           deadline = COALESCE($3, deadline),
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [title, description, deadline, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { message: 'Task not found' } });
    }

    // Fetch creator to maintain same response structure
    const task = result.rows[0];
    const creatorRes = await db.query(`SELECT full_name, role FROM users WHERE id = $1`, [task.creator_id]);
    const creator = creatorRes.rows[0] || { full_name: 'Unknown', role: 'UNK' };

    res.json({ success: true, data: { ...task, creator_name: creator.full_name, creator_role: creator.role } });
  } catch (err) {
    console.error('Update task error:', err);
    res.status(500).json({ success: false, error: { message: 'Failed to update task.' } });
  }
};

exports.toggleTaskComplete = async (req, res) => {
  try {
    const { id } = req.params;
    const { is_completed } = req.body;

    const completed_at = is_completed ? new Date() : null;

    const result = await db.query(
      `UPDATE startup_tasks
       SET is_completed = $1,
           completed_at = $2,
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [is_completed, completed_at, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { message: 'Task not found' } });
    }

    const task = result.rows[0];
    const creatorRes = await db.query(`SELECT full_name, role FROM users WHERE id = $1`, [task.creator_id]);
    const creator = creatorRes.rows[0] || { full_name: 'Unknown', role: 'UNK' };

    // Notification logic
    try {
      const startupRes = await db.query(`SELECT user_id, advisor_id, name FROM startups WHERE id = $1`, [task.startup_id]);
      if (startupRes.rows.length > 0) {
        const innovatorId = startupRes.rows[0].user_id;
        const advId = startupRes.rows[0].advisor_id;
        const projectTitle = startupRes.rows[0].name;

        // Note: checking who marked it complete could be better, but assuming current user
        if (req.user.role === 'ADV' && is_completed) {
            await createNotificationInternal(innovatorId, 'success', 'Task Completed', `Advisor marked task as completed: ${task.title}`, `/dashboard/innovator?tab=incubation&subtab=tasks`);
        } else if (req.user.role === 'STU' && is_completed) {
            if (advId) {
              await createNotificationInternal(advId, 'success', 'Task Completed', `Startup ${projectTitle} completed a task: ${task.title}`, `/dashboard/advisor?tab=startups&startup=${task.startup_id}&subtab=tasks`);
            }
        }
      }
    } catch (notifErr) {
      console.error('Task notification error:', notifErr);
    }

    res.json({ success: true, data: { ...task, creator_name: creator.full_name, creator_role: creator.role } });
  } catch (err) {
    console.error('Toggle task complete error:', err);
    res.status(500).json({ success: false, error: { message: 'Failed to toggle task completion.' } });
  }
};

exports.deleteTask = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if the user is the creator (or perhaps we allow both to delete. For now, let's allow both STU and ADV linked to it)
    // To keep it simple, we just delete it based on ID. The route guards should ideally protect this.
    const result = await db.query(
      `DELETE FROM startup_tasks WHERE id = $1 RETURNING id`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { message: 'Task not found' } });
    }

    res.json({ success: true, data: { id } });
  } catch (err) {
    console.error('Delete task error:', err);
    res.status(500).json({ success: false, error: { message: 'Failed to delete task.' } });
  }
};
