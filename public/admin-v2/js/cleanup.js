// public/admin-v2/js/cleanup.js
import { apiJson, requireAdmin, escapeHtml, toast, confirmDialog } from './admin-common.js';

requireAdmin();

async function loadStats() {
    const container = document.getElementById('stats-container');
    const result = await apiJson('/admin/cleanup/stats');

    if (!result.ok || !result.data?.success) {
        container.innerHTML = `<div class="error">Ошибка загрузки: ${escapeHtml(result.error || result.data?.error || '')}</div>`;
        toast(result.error || 'Ошибка загрузки статистики', 'error');
        return;
    }

    const data = result.data;
    const c = data.counts;

    container.innerHTML = `
        <div class="stat-card"><div class="stat-label">💾 Размер БД</div><div class="stat-value">${escapeHtml(data.dbSize)}</div></div>
        <div class="stat-card"><div class="stat-label">👥 Пользователей</div><div class="stat-value">${escapeHtml(String(c.users))}</div></div>
        <div class="stat-card"><div class="stat-label">💬 Сообщений в общем чате</div><div class="stat-value">${escapeHtml(String(c.chat_msgs))}</div></div>
        <div class="stat-card"><div class="stat-label">🔒 Личных сообщений</div><div class="stat-value">${escapeHtml(String(c.private_msgs))}</div></div>
        <div class="stat-card"><div class="stat-label">⚠️ Жалоб</div><div class="stat-value">${escapeHtml(String(c.reports))}</div></div>
        <div class="stat-card"><div class="stat-label">🚫 Запрещённых слов</div><div class="stat-value">${escapeHtml(String(c.banned_words))}</div></div>
        <div class="stat-card"><div class="stat-label">🗑️ Мягко удалённых (общий)</div><div class="stat-value warning">${escapeHtml(String(c.soft_deleted_chat))}</div></div>
        <div class="stat-card"><div class="stat-label">🗑️ Мягко удалённых (личные)</div><div class="stat-value warning">${escapeHtml(String(c.soft_deleted_private))}</div></div>
        <div class="stat-card"><div class="stat-label">🖼️ Файлов на диске</div><div class="stat-value">${escapeHtml(String(data.uploads.files))} (${escapeHtml(String(data.uploads.sizeMB))} MB)</div></div>
    `;

    let tablesHtml = '<h3 style="margin-top:20px;color:#2c3e50;">📋 Размеры таблиц</h3><div class="tables-list">';
    (data.tables || []).forEach(t => {
        tablesHtml += `<div class="table-row"><span>${escapeHtml(t.table)}</span><span>${escapeHtml(t.size)}</span></div>`;
    });
    tablesHtml += '</div>';
    container.innerHTML += tablesHtml;
}

async function runAction(path, body, resultEl, successMsg) {
    resultEl.textContent = '⏳ Выполняется...';
    resultEl.className = 'result';

    const result = await apiJson(path, {
        method: 'POST',
        body: JSON.stringify(body || {}),
    });

    if (result.ok) {
        resultEl.textContent = '✅ ' + successMsg(result.data || {});
        resultEl.className = 'result success';
        toast('Операция выполнена', 'success');
        loadStats();
    } else {
        resultEl.textContent = '❌ ' + (result.error || 'Ошибка');
        resultEl.className = 'result error';
        toast(result.error || 'Ошибка', 'error');
    }
}

document.getElementById('btn-orphaned').addEventListener('click', async () => {
    const ok = await confirmDialog('Удалить неиспользуемые картинки?', {
        title: 'Очистка',
        confirmText: 'Удалить',
        danger: true,
    });
    if (!ok) return;

    runAction('/admin/cleanup/orphaned-images', {},
        document.getElementById('orphaned-result'),
        d => `Удалено файлов: ${d.deleted ?? 0}`);
});

document.getElementById('btn-soft-deleted').addEventListener('click', async () => {
    const ok = await confirmDialog('Физически удалить все is_deleted = true?', {
        title: 'Очистка',
        confirmText: 'Удалить',
        danger: true,
    });
    if (!ok) return;

    runAction('/admin/cleanup/soft-deleted', {},
        document.getElementById('soft-deleted-result'),
        d => `Удалено: общий ${d.chat ?? 0}, личные ${d.private ?? 0}`);
});

document.getElementById('btn-old-messages').addEventListener('click', async () => {
    const days = document.getElementById('days-input').value;
    if (!days || Number(days) <= 0) {
        toast('Введите количество дней', 'warning');
        return;
    }

    const ok = await confirmDialog(`Безвозвратно удалить всё старше ${days} дней?`, {
        title: 'Очистка',
        confirmText: 'Удалить',
        danger: true,
    });
    if (!ok) return;

    runAction('/admin/cleanup/old-messages', { days },
        document.getElementById('old-messages-result'),
        d => `Удалено: общий ${d.chat ?? 0}, личные ${d.private ?? 0}, жалобы ${d.reports ?? 0}`);
});

document.getElementById('btn-vacuum').addEventListener('click', async () => {
    const ok = await confirmDialog('Выполнить VACUUM ANALYZE?', {
        title: 'Оптимизация',
        confirmText: 'Запустить',
    });
    if (!ok) return;

    runAction('/admin/cleanup/vacuum', {},
        document.getElementById('vacuum-result'),
        () => 'Оптимизация завершена');
});

loadStats();