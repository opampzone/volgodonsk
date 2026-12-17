// public/admin-v2/js/suspicious.js
import {
    apiJson,
    requireAdmin,
    escapeHtml,
    toast,
    confirmDialog,
    formatDateTime,
} from './admin-common.js';

requireAdmin();

const list = document.getElementById('suspicious-list');

async function loadSuspicious() {
    const result = await apiJson('/admin/suspicious-users');

    if (!result.ok || !result.data?.success) {
        list.innerHTML = `<div class="error">Ошибка загрузки: ${escapeHtml(result.error || result.data?.error || '')}</div>`;
        toast(result.error || 'Ошибка загрузки', 'error');
        return;
    }

    const users = result.data.users || [];
    if (users.length === 0) {
        list.innerHTML = '<div class="empty">✅ Подозрительных не обнаружено</div>';
        return;
    }

    list.innerHTML = users.map(u => `
        <div class="user-card">
            <div class="user-info">
                <div class="user-avatar" style="background:#ff9800;">⚠️</div>
                <div class="user-details">
                    <div class="user-name">
                        ${escapeHtml(u.full_name || u.login)}
                        ${u.is_banned ? '<span class="banned-badge">Забанен</span>' : ''}
                    </div>
                    <div class="user-meta">Логин: ${escapeHtml(u.login)}</div>
                    <div class="user-meta" style="color:#ff9800;font-weight:600;margin-top:4px;">📨 ${escapeHtml(String(u.total))} сообщений</div>
                    <div class="user-meta" style="font-size:0.8rem;">Личных: ${escapeHtml(String(u.private_count))} · В общем: ${escapeHtml(String(u.chat_count))}</div>
                </div>
            </div>
            <div class="user-actions">
                <button class="btn btn-view-chats" data-id="${escapeHtml(u.id)}" data-name="${escapeHtml(u.full_name || u.login)}" style="background:#9c27b0;color:white;margin-bottom:8px;">🔍 Диалоги</button>
                ${!u.is_banned ? `<button class="btn btn-ban" data-ban-id="${escapeHtml(u.id)}">🚫 Забанить</button>` : ''}
            </div>
        </div>
    `).join('');
}

list.addEventListener('click', (e) => {
    const viewBtn = e.target.closest('.btn-view-chats');
    if (viewBtn) {
        viewChats(viewBtn.dataset.id, viewBtn.dataset.name);
        return;
    }

    const banBtn = e.target.closest('[data-ban-id]');
    if (banBtn) banUser(banBtn.dataset.banId);
});

async function viewChats(userId, userName) {
    const result = await apiJson(`/admin/users/${encodeURIComponent(userId)}/private-chats`);

    if (!result.ok || !result.data?.success) {
        toast(result.error || 'Ошибка загрузки диалогов', 'error');
        return;
    }

    const chats = result.data.chats || [];
    if (chats.length === 0) {
        toast('У пользователя нет личных диалогов', 'info');
        return;
    }

    const chatList = chats.map((c, i) =>
        `${i + 1}. ${c.partner_name || c.partner_login} — ${c.message_count} сообщ. (${formatDateTime(c.last_message_at)})`
    ).join('\n');

    const sel = prompt(`Диалоги ${userName}:\n\n${chatList}\n\nВведите номер (1-${chats.length}):`);
    const idx = parseInt(sel, 10);

    if (idx >= 1 && idx <= chats.length) {
        const c = chats[idx - 1];
        window.location.href =
            `chat-view.html?user1=${encodeURIComponent(userId)}` +
            `&user2=${encodeURIComponent(c.partner_id)}` +
            `&name1=${encodeURIComponent(userName)}` +
            `&name2=${encodeURIComponent(c.partner_name || c.partner_login)}`;
    }
}

async function banUser(id) {
    const ok = await confirmDialog('Забанить пользователя?', {
        title: 'Бан пользователя',
        confirmText: 'Забанить',
        danger: true,
    });
    if (!ok) return;

    const result = await apiJson(`/admin/users/${encodeURIComponent(id)}/ban`, {
        method: 'POST',
    });

    if (result.ok) {
        toast('Пользователь забанен', 'success');
        loadSuspicious();
    } else {
        toast(result.error || 'Ошибка', 'error');
    }
}

loadSuspicious();