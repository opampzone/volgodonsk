-- Внешние ключи для admin_chat_access:
-- при удалении администратора или пользователя запись аудита удаляется каскадно.
-- Сироты предварительно проверены: 0.
-- Таблица маленькая, обычный ADD CONSTRAINT безопасен (FK не поддерживает CONCURRENTLY).

ALTER TABLE admin_chat_access
  ADD CONSTRAINT admin_chat_access_admin_id_fkey
  FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE admin_chat_access
  ADD CONSTRAINT admin_chat_access_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;