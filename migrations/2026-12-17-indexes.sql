-- Индексы по результатам аудита. Применять без BEGIN/COMMIT:
-- CREATE INDEX CONCURRENTLY нельзя выполнять внутри транзакции.

-- 1. chat_messages: поиск сообщений пользователя (checkSpam, выборки по автору)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_chat_messages_user_created
  ON chat_messages (user_id, created_at DESC);

-- 2. chat_reports: список жалоб в админке (ORDER BY created_at DESC LIMIT)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_chat_reports_created
  ON chat_reports (created_at DESC);

-- 3. chat_reports: удаление аккаунта (WHERE reporter_id=$1 OR reported_user_id=$1)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_chat_reports_reporter
  ON chat_reports (reporter_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_chat_reports_reported
  ON chat_reports (reported_user_id);

-- 4. private_messages: непрочитанные (unread-counts, mark-read)
-- Partial index: только строки is_read = false; покрывает и receiver_id, и sender_id
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_private_unread_receiver_sender
  ON private_messages (receiver_id, sender_id) WHERE is_read = false;

-- 5. private_messages: подозрительная активность (created_at > NOW() - interval)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_private_messages_created
  ON private_messages (created_at DESC);

-- 6. users: список в админке (ORDER BY created_at DESC LIMIT 1000)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_created
  ON users (created_at DESC);