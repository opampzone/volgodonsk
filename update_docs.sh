#!/bin/bash
set -e

# Автоматическое определение текущей директории проекта
PROJECT_DIR=$(pwd)
OUT_FILE="$PROJECT_DIR/ARCHITECTURE.md"
CURRENT_DATE=$(date +"%Y-%m-%d %H:%M")

echo "🔄 Начало генерации технической документации..."
echo "📁 Директория проекта: $PROJECT_DIR"

# 1. Заголовок документа
cat << 'HEADER_EOF' > "$OUT_FILE"
# Техническая документация проекта «Электроника Волгодонска»

**URL:** https://elplus7.ru  
**Директория:** `PROJECT_DIR_PLACEHOLDER`  
**Последнее обновление:** DATE_PLACEHOLDER

---

## 1. Инфраструктура и стек технологий

* **Сервер:** VPS Ubuntu 24.04 LTS (1 vCPU, 2 ГБ RAM, локация: РФ, соответствие 152-ФЗ).
* **Панель управления:** ISPmanager.
* **Веб-сервер:** Nginx 1.24 (SSL Let's Encrypt, раздача статики из `public/`, проксирование `/api/` и `/socket.io/` на порт 3001).
* **Backend:** Node.js (>=22) + Express (`src/server.js`), управление процессами через **PM2**.
* **База данных:** PostgreSQL 16 (БД: `volgodonsk`, пользователь: `volg_user`).
* **Real-time:** Socket.IO 4.7.x.
* **Обработка файлов:** `Multer` (загрузка), `Sharp` (сжатие в WebP), `SheetJS` (парсинг XLSX/CSV).
* **Почтовый сервис:** `Nodemailer` (SMTP Яндекс.Почты).
* **Frontend:** Vanilla HTML5, CSS3, ES6+ JavaScript, PWA (`manifest.json`, `sw.js`).

---

## 2. Структура директорий и файлов

```text
HEADER_EOF

# Замена плейсхолдеров на реальные значения
sed -i "s|PROJECT_DIR_PLACEHOLDER|$PROJECT_DIR|g" "$OUT_FILE"
sed -i "s|DATE_PLACEHOLDER|$CURRENT_DATE|g" "$OUT_FILE"

# 2. Генерация дерева файлов (исключая скрытые, node_modules и загрузки)
find . -maxdepth 3 -not -path "*/.*" -not -path "./node_modules*" -not -path "./public/uploads/*" -not -path "./ARCHITECTURE.md" | sort >> "$OUT_FILE"

echo '```' >> "$OUT_FILE"
echo '' >> "$OUT_FILE"
echo '---' >> "$OUT_FILE"
echo '' >> "$OUT_FILE"
echo '## 3. Схема базы данных PostgreSQL' >> "$OUT_FILE"
echo '' >> "$OUT_FILE"

# 3. Безопасная попытка получить схему БД (не прервет скрипт, если нет прав)
echo "📊 Попытка получения схемы БД..."
if command -v psql >/dev/null 2>&1; then
    if sudo -u postgres psql -d volgodonsk -P pager=off -c "\dt public.*" -c "\d public.*" >> "$OUT_FILE" 2>/dev/null; then
        echo "✅ Схема БД успешно добавлена."
    else
        echo '⚠️ Не удалось получить схему БД. Убедитесь, что скрипт запущен на сервере с правами sudo, или настройте `.pgpass`.' >> "$OUT_FILE"
    fi
else
    echo '⚠️ Утилита psql не найдена. Раздел схемы БД пропущен.' >> "$OUT_FILE"
fi

echo '' >> "$OUT_FILE"
echo '---' >> "$OUT_FILE"
echo '' >> "$OUT_FILE"
echo '## 4. Карта REST API эндпоинтов (`src/`)' >> "$OUT_FILE"
echo '' >> "$OUT_FILE"
echo '```text' >> "$OUT_FILE"

# 4. Поиск маршрутов API
grep -rnE "app\.(get|post|put|delete|patch)|router\.(get|post|put|delete|patch)" src/ | sed "s/:[[:space:]]*/ -> /" >> "$OUT_FILE" || echo "Маршруты не найдены." >> "$OUT_FILE"

echo '```' >> "$OUT_FILE"
echo '' >> "$OUT_FILE"
echo '---' >> "$OUT_FILE"
echo '' >> "$OUT_FILE"
echo '## 5. Карта событий Socket.IO (`src/` и `public/chat_js/`)' >> "$OUT_FILE"
echo '' >> "$OUT_FILE"
echo '```text' >> "$OUT_FILE"

# 5. Поиск событий Socket.IO
grep -rnE "io\.(emit|to)|socket\.(on|emit)" src/ public/chat_js/ | sed "s/:[[:space:]]*/ -> /" >> "$OUT_FILE" || echo "События не найдены." >> "$OUT_FILE"

echo '```' >> "$OUT_FILE"
echo '' >> "$OUT_FILE"
echo '---' >> "$OUT_FILE"
echo '' >> "$OUT_FILE"

# 6. Футер с командами
cat << 'FOOTER_EOF' >> "$OUT_FILE"
## 6. Команды обслуживания и эксплуатации

* **Обновить эту документацию:** `./update_docs.sh`
* **Запуск в режиме разработки:** `npm run dev`
* **Статус и перезапуск бэкенда:** `pm2 status` / `pm2 restart ecosystem.config.js`
* **Просмотр логов:** `pm2 logs --lines 50`
* **Очистка устаревших файлов:** `npm run cleanup`
* **Резервная копия БД:** `pg_dump -U volg_user -h localhost volgodonsk > backup_volgodonsk_$(date +%F).sql` *(требует настроенного `.pgpass` для работы в cron)*
* **Проверка конфигурации Nginx:** `sudo nginx -t && sudo systemctl reload nginx`
FOOTER_EOF

LINES_COUNT=$(wc -l < "$OUT_FILE")
echo "✅ Готово! Файл ARCHITECTURE.md успешно обновлен ($LINES_COUNT строк)."