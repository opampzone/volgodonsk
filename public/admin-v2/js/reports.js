// public/admin-v2/js/reports.js
import {
    apiJson,
    requireAdmin,
    escapeHtml,
    toast,
    confirmDialog,
    formatDateTime,
    UUID_RE,
} from './admin-common.js';

requireAdmin();

const reportsList = document.getElementById('reports-list');

const PAGE_SIZE = 50;
const MAX_LIMIT = 200;

let allReports = [];
let total = 0;
let pendingCount = 0;
let hasMore = false;
let loading = false;

// ВАЖНО: бэкенд (admin.js) принимает только
// ['pending','new','reviewed','resolved','rejected'].
// Кнопка «Отклонить» должна слать 'rejected', НЕ 'dismissed'.
const STATUS_TEXT = {
    new: '🆕 Новая',
    pending: '🕓 В ожидании',
    reviewed: '✅ Рассмотрено',
    resolved: '✔️ Решено',
    rejected: '❌ Отклонено',
};
const STATUS_CLASS = {
    reviewed: 'status-reviewed',
    rejected: 'status-dismissed',
};

// --- Загрузка ---

async function loadFirstPage() {
    allReports = [];
    hasMore = false;
    await fetchPage(0, PAGE_SIZE);
}

async function loadNextPage() {
    if (!hasMore || loading) return;
    await fetchPage(allReports.length, PAGE_SIZE);
}

async function fetchPage(offset, limit) {
    loading = true;
    try {
        const result = await apiJson(`/admin/reports?limit=${limit}&offset=${offset}`);

        if (!result.ok || !result.data?.success) {
            const errMsg = result.error || result.data?.error || 'Ошибка загрузки';
            if (allReports.length === 0) {
                reportsList.innerHTML = `<div class="error">Ошибка загрузки: ${escapeHtml(errMsg)}</div>`;
            }
            toast(errMsg, 'error');
            return;
        }

        const data = result.data;
        const reports = Array.isArray(data.reports) ? data.reports : [];

        allReports = offset === 0 ? reports : allReports.concat(reports);
        total = data.total ?? allReports.length;
        pendingCount = data.pendingCount ?? 0;
        hasMore = !!data.hasMore;

        renderReports();
    } finally {
        loading = false;
    }
}

// После действия (статус/удаление/бан) перезагружаем столько, сколько было
// загружено, чтобы не сбрасывать пользователя на первую страницу.
async function reloadAfterAction() {
    const want = Math.min(Math.max(allReports.length, PAGE_SIZE), MAX_LIMIT);
    allReports = [];
    hasMore = false;
    await fetchPage(0, want);
}

// --- Рендеринг ---

function renderReports() {
    if (allReports.length === 0) {
        reportsList.innerHTML = '<div class="empty">Жалоб нет ✅</div>';
        return;
    }

    const cardsHtml = allReports.map(renderReport).join('');

    const footerHtml = `
        <div class="reports-footer" style="margin-top:20px;text-align:center;color:#666;font-size:14px;">
            <div style="margin-bottom:10px;">
                Показано ${allReports.length} из ${total}
                ${pendingCount > 0
                    ? `· <strong style="color:#c62828;">необработанных: ${pendingCount}</strong>`
                    : ''}
            </div>
            ${hasMore
                ? `<button type="button" class="btn" id="btn-load-more-reports">Загрузить ещё</button>`
                : (total > 0 ? '<div style="color:#4caf50;">Все жалобы загружены</div>' : '')
            }
        </div>
    `;

    reportsList.innerHTML = cardsHtml + footerHtml;
}

function renderReport(r) {
    const statusText = STATUS_TEXT[r.status] || '❌ Отклонено';
    const statusClass = STATUS_CLASS[r.status] || '';
    const date = formatDateTime(r.created_at);
    const safeId = escapeHtml(String(r.id));

    const canViewChat =
        r.reporter_id && r.reported_user_id &&
        UUID_RE.test(r.reporter_id) && UUID_RE.test(r.reported_user_id);

    return `
        <div class="report-card ${statusClass}">
            <div class="report-header">
                <span class="report-status">${statusText}</span>
                <span class="report-date">${escapeHtml(date)}</span>
            </div>
            <div class="report-info">
                <div class="info-row"><strong>Жалобщик:</strong> ${escapeHtml(r.reporter_name || 'Неизвестно')}</div>
                <div class="info-row"><strong>На пользователя:</strong> ${escapeHtml(r.reported_name || 'Неизвестно')}</div>
                <div class="info-row"><strong>Причина:</strong> ${escapeHtml(r.reason || '—')}</div>
                ${r.comment ? `<div class="info-row"><strong>Комментарий:</strong> ${escapeHtml(r.comment)}</div>` : ''}
            </div>
            ${r.message_text || r.message_image ? `
                <div class="message-preview">
                    <strong>Сообщение:</strong>
                    <div class="message-text">${escapeHtml(r.message_text || '')}</div>
                    ${r.message_image ? `<img src="${escapeHtml(r.message_image)}" alt="Изображение">` : ''}
                </div>
            ` : ''}
            <div class="report-actions">
                <button class="btn btn-review" data-act="status" data-id="${safeId}" data-status="reviewed">✓ Рассмотрено</button>
                <button class="btn btn-dismiss" data-act="status" data-id="${safeId}" data-status="rejected">✗ Отклонить</button>
                <button class="btn btn-delete" data-act="delete-message" data-id="${safeId}">🗑 Удалить сообщение</button>
                <button class="btn btn-ban" data-act="ban" data-id="${safeId}">🚫 Забанить</button>
                ${canViewChat ? `
                    <button class="btn btn-view-chat"
                        data-act="view-chat"
                        data-u1="${escapeHtml(r.reporter_id)}"
                        data-u2="${escapeHtml(r.reported_user_id)}"
                        data-n1="${escapeHtml(r.reporter_name || '')}"
                        data-n2="${escapeHtml(r.reported_name || '')}">🔍 Просмотреть диалог</button>
                ` : ''}
            </div>
        </div>
    `;
}

// --- Делегирование (один обработчик вместо N) ---

reportsList.addEventListener('click', (e) => {
    if (e.target.id === 'btn-load-more-reports') {
        loadNextPage();
        return;
    }
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    handleAction(btn);
});

// --- Действия ---

async function handleAction(btn) {
    const { act, id } = btn.dataset;

    if (act === 'view-chat') {
        const { u1, u2, n1, n2 } = btn.dataset;
        window.location.href =
            `chat-view.html?user1=${encodeURIComponent(u1)}&user2=${encodeURIComponent(u2)}` +
            `&name1=${encodeURIComponent(n1)}&name2=${encodeURIComponent(n2)}`;
        return;
    }

    let confirmMsg = null;
    if (act === 'delete-message') confirmMsg = 'Удалить сообщение из жалобы?';
    if (act === 'ban') confirmMsg = 'Забанить пользователя из жалобы?';

    if (confirmMsg) {
        const ok = await confirmDialog(confirmMsg, {
            title: 'Подтверждение',
            confirmText: act === 'ban' ? 'Забанить' : 'Удалить',
            danger: act === 'ban',
        });
        if (!ok) return;
    }

    let endpoint, options;
    if (act === 'status') {
        endpoint = `/admin/reports/${encodeURIComponent(id)}/status`;
        options = { method: 'POST', body: JSON.stringify({ status: btn.dataset.status }) };
    } else if (act === 'delete-message') {
        endpoint = `/admin/reports/${encodeURIComponent(id)}/delete-message`;
        options = { method: 'POST' };
    } else if (act === 'ban') {
        endpoint = `/admin/reports/${encodeURIComponent(id)}/ban-user`;
        options = { method: 'POST' };
    } else {
        return;
    }

    btn.disabled = true;
    const result = await apiJson(endpoint, options);

    if (result.ok) {
        await reloadAfterAction();
    } else {
        toast(result.error || 'Ошибка', 'error');
        btn.disabled = false;
    }
}

// --- Старт ---

loadFirstPage();