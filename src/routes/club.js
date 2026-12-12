// src/routes/club.js
const pool = require('../config/db');
const { authRequired } = require('../middleware/auth');

module.exports = function(app) {
  
  // Получить список участников клуба
  app.get('/api/volgodonsk/club/members', authRequired, async (req, res) => {
    try {
      const { rows } = await pool.query(`
        SELECT 
          u.id, 
          u.full_name, 
          u.roles, 
          u.location, 
          u.interests, 
          u.suggestions, 
          u.telegram,
          COUNT(c.id) as components_count
        FROM users u
        LEFT JOIN components c ON c.user_id = u.id
        WHERE u.is_banned = false
        GROUP BY u.id
        ORDER BY u.full_name ASC
      `);
      
      res.json({ success: true, members: rows });
    } catch (e) {
      console.error('club members:', e);
      res.status(500).json({ success: false, error: 'Ошибка сервера' });
    }
  });
};