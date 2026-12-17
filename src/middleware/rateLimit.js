// src/middleware/rateLimit.js
const rateLimit = require('express-rate-limit');

const common = {
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Слишком много запросов. Попробуйте позже.' }
};

// Ключ лимита — по пользователю. Такие лимитеры ставятся ПОСЛЕ authRequired,
// поэтому req.user всегда есть. Это защищает от ложных срабатываний при
// общем IP (офис/NAT) и от обхода через смену IP одним пользователем.
const byUser = (req) => `user:${req.user?.id || 'anon'}`;

module.exports = {
  loginLimiter: rateLimit({ ...common, windowMs: 15 * 60 * 1000, max: 10, skipSuccessfulRequests: true }),
  registerLimiter: rateLimit({ ...common, windowMs: 60 * 60 * 1000, max: 5 }),
  passwordLimiter: rateLimit({ ...common, windowMs: 60 * 60 * 1000, max: 5 }),
  passwordResetLimiter: rateLimit({ ...common, windowMs: 15 * 60 * 1000, max: 10 }),
  messageLimiter: rateLimit({ ...common, windowMs: 60 * 1000, max: 60 }),
  reportLimiter: rateLimit({ ...common, windowMs: 60 * 60 * 1000, max: 20 }),
  apiLimiter: rateLimit({ ...common, windowMs: 60 * 1000, max: 300 }),

  // Тяжёлые операции со складом компонентов (ставятся после authRequired).
  // upload: DELETE всего склада + до 5000 INSERT в транзакции — 10/час на пользователя.
  componentsUploadLimiter: rateLimit({
    ...common,
    windowMs: 60 * 60 * 1000,
    max: 10,
    keyGenerator: byUser,
    message: { success: false, error: 'Слишком частые загрузки склада. Попробуйте позже.' }
  }),
  // update: до 1000 UPDATE в транзакции; delete: массовое удаление — 30/час на пользователя.
  componentsMutateLimiter: rateLimit({
    ...common,
    windowMs: 60 * 60 * 1000,
    max: 30,
    keyGenerator: byUser,
    message: { success: false, error: 'Слишком много изменений склада. Попробуйте позже.' }
  })
};