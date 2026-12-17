// src/middleware/auth.js
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { SECRET, COOKIE_NAME } = require('../config/jwt');

function extractToken(req) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) return auth.slice(7);
  if (req.cookies && req.cookies[COOKIE_NAME]) return req.cookies[COOKIE_NAME];
  return null;
}

async function authRequired(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ success: false, error: 'Требуется авторизация' });
    }

    let payload;
    try {
      payload = jwt.verify(token, SECRET);
    } catch (e) {
      return res.status(401).json({ success: false, error: 'Недействительный токен' });
    }

    // ВАЖНО: переменная называется payload, а не decoded.
    // В предыдущей версии здесь был ReferenceError — любой authRequired падал.
    const { rows } = await pool.query(
      'SELECT id, login, is_admin, is_banned, token_version FROM users WHERE id = $1',
      [payload.sub]
    );
    if (rows.length === 0) {
      return res.status(401).json({ success: false, error: 'Пользователь не найден' });
    }

    const user = rows[0];

    // Бан проверяем по БД, а не только по токену — иначе забаненный
    // продолжит работать до истечения JWT.
    if (user.is_banned) {
      return res.status(403).json({ success: false, error: 'Аккаунт заблокирован' });
    }

    // Отзыв токена при смене пароля / бане / инкременте token_version.
    // Токены, выданные до миграции (без tv), пропускаем — они протухнут
    // за EXPIRES_IN (7 дней). После деплоя auth.js все новые токены
    // будут с tv, и проверка заработает в полную силу.
    if (typeof payload.tv === 'number' && user.token_version !== payload.tv) {
      return res.status(401).json({ success: false, error: 'Сессия устарела, войдите заново' });
    }

    req.user = user;
    next();
  } catch (e) {
    console.error('authRequired:', e);
    return res.status(500).json({ success: false, error: 'Ошибка авторизации' });
  }
}

function adminRequired(req, res, next) {
  if (!req.user || !req.user.is_admin) {
    return res.status(403).json({ success: false, error: 'Доступ только для администратора' });
  }
  next();
}

module.exports = { authRequired, adminRequired, extractToken };