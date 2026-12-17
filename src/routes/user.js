// src/routes/user.js
const pool = require('../config/db');
const { authRequired } = require('../middleware/auth');

// Очистка пользовательского текста: убираем управляющие символы, обрезаем длину.
// HTML здесь не экранируем — экранирование выполняется на клиенте при выводе
// (club.js и др. используют escapeHtml). Это избегает двойного экранирования.
function cleanText(value, maxLen) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

module.exports = function(app) {

  // === ПОЛУЧИТЬ интересы и предложения пользователя ===
  app.get('/api/volgodonsk/user/interests', authRequired, async (req, res) => {
    try {
      const { rows } = await pool.query(
        'SELECT interests, suggestions FROM users WHERE id = $1',
        [req.user.id]
      );

      if (rows.length === 0) {
        return res.status(404).json({ success: false, error: 'Пользователь не найден' });
      }

      // Плоский формат — именно его ожидает dashboard.js
      res.json({
        success: true,
        interests: rows[0].interests || '',
        suggestions: rows[0].suggestions || ''
      });
    } catch (e) {
      console.error('❌ Get interests:', e);
      res.status(500).json({ success: false, error: 'Ошибка сервера' });
    }
  });

  // === СОХРАНИТЬ интересы и предложения пользователя ===
  app.post('/api/volgodonsk/user/interests', authRequired, async (req, res) => {
    try {
      const { interests, suggestions } = req.body || {};

      const cleanInterests = cleanText(interests, 500);
      const cleanSuggestions = cleanText(suggestions, 2000);

      await pool.query(
        'UPDATE users SET interests = $1, suggestions = $2 WHERE id = $3',
        [cleanInterests, cleanSuggestions, req.user.id]
      );

      res.json({ success: true, message: 'Данные успешно сохранены!' });
    } catch (e) {
      console.error('❌ Save interests:', e);
      res.status(500).json({ success: false, error: 'Ошибка сервера при сохранении' });
    }
  });
};