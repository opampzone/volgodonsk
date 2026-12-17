// src/server.js
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const path = require('path');
const fs = require('fs');
const http = require('http');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');

const pool = require('./config/db');
const { loadSettings } = require('./config/settings');
const { SECRET, COOKIE_NAME } = require('./config/jwt');
const { authRequired } = require('./middleware/auth');
const { apiLimiter } = require('./middleware/rateLimit');

const app = express();
const server = http.createServer(app);

app.set('trust proxy', 1);

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://elplus7.ru')
  .split(',').map(s => s.trim()).filter(Boolean);

const io = new Server(server, {
  cors: { origin: ALLOWED_ORIGINS, methods: ['GET', 'POST'], credentials: true }
});

const PORT = process.env.PORT || 3001;
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'chat');

// ⚠️ ВНИМАНИЕ: scriptSrc с 'unsafe-inline' фактически отключает защиту CSP
// от XSS. Это отдельная задача — убрать 'unsafe-inline' и перейти на nonce/hash
// после того, как фронтенд избавится от inline-обработчиков. Не трогаем
// в этом патче, чтобы не сломать текущий UI.
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'", "ws:", "wss:"],
      fontSrc: ["'self'", "data:"],
      objectSrc: ["'none'"],
      frameAncestors: ["'self'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: []
    }
  },
  crossOriginResourcePolicy: { policy: 'same-site' }
}));

app.use(cors({ origin: ALLOWED_ORIGINS, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.use('/api/', apiLimiter);

// Блокируем прямую отдачу /uploads/
app.use('/uploads', (req, res) => res.status(404).end());

// Статика
app.use(express.static(path.join(__dirname, '../public'), {
  setHeaders: (res, p) => {
    if (p.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
  }
}));

// Защищённая отдача изображений чата
app.get('/api/volgodonsk/media/:filename', authRequired, (req, res) => {
  const { filename } = req.params;
  if (filename.includes('/') || filename.includes('..') || filename.includes('\\')) {
    return res.status(400).json({ error: 'Некорректное имя' });
  }
  const filePath = path.join(UPLOAD_DIR, filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Файл не найден' });
  res.setHeader('Content-Type', 'image/webp');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.sendFile(filePath);
});

// Совместимость со старыми URL
app.get('/uploads/chat/:filename', authRequired, (req, res) => {
  const { filename } = req.params;
  if (filename.includes('/') || filename.includes('..') || filename.includes('\\')) {
    return res.status(400).json({ error: 'Некорректное имя' });
  }
  const filePath = path.join(UPLOAD_DIR, filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Файл не найден' });
  res.setHeader('Content-Type', 'image/webp');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.sendFile(filePath);
});

app.set('io', io);

// === Socket.IO с аутентификацией ===
const onlineUsers = new Map();

io.use(async (socket, next) => {
  try {
    let token = socket.handshake.auth?.token;
    if (!token) {
      const cookies = socket.handshake.headers.cookie || '';
      const m = cookies.split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE_NAME + '='));
      if (m) token = decodeURIComponent(m.slice(COOKIE_NAME.length + 1));
    }
    if (!token) return next(new Error('no_token'));

    let payload;
    try {
      payload = jwt.verify(token, SECRET);
    } catch {
      return next(new Error('invalid_token'));
    }

    // НОВОЕ: выбираем token_version и проверяем, что токен не отозван
    // (смена пароля, бан). Без этой проверки забаненный пользователь
    // с открытым сокетом продолжал бы получать события new_message.
    const { rows } = await pool.query(
      'SELECT id, is_banned, token_version FROM users WHERE id = $1',
      [payload.sub]
    );
    if (rows.length === 0) return next(new Error('user_not_found'));
    if (rows[0].is_banned) return next(new Error('banned'));

    if (typeof payload.tv === 'number' && rows[0].token_version !== payload.tv) {
      return next(new Error('token_revoked'));
    }

    socket.userId = rows[0].id;
    next();
  } catch (e) {
    next(new Error('auth_error'));
  }
});

io.on('connection', (socket) => {
  const uid = socket.userId;
  socket.join(uid);

  if (!onlineUsers.has(uid)) onlineUsers.set(uid, new Set());
  onlineUsers.get(uid).add(socket.id);
  io.emit('users_online', Array.from(onlineUsers.keys()));

  socket.on('disconnect', () => {
    const set = onlineUsers.get(uid);
    if (set) {
      set.delete(socket.id);
      if (set.size === 0) {
        onlineUsers.delete(uid);
        io.emit('users_online', Array.from(onlineUsers.keys()));
      }
    }
  });
});

// Роуты
require('./routes/auth')(app);
require('./routes/components')(app);
require('./routes/password')(app);
require('./routes/user')(app);
require('./routes/chat')(app, io);
require('./routes/admin')(app, io);
require('./routes/repairmen')(app);
require('./routes/club')(app);

loadSettings().then(() => {
  server.listen(PORT, () => {
    console.log(`🚀 Сервер на порту ${PORT}`);
  });
});