// public/admin-v2/js/chat-view.js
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

const p = new URLSearchParams(window.location.search);
const userId1 = p.get('user1') || '';
const userId2 = p.get('user2') || '';
const userName1 = p.get('name1') || 'Пользователь 1';
const userName2 = p.get('name2') || 'Пользователь 2';

const chatViewContent = document.getElementById('chat-view-content');

async function loadChat() {
    if (!UUID_RE.test(userId1) || !UUID_RE.test(userId2)) {
        chatViewContent.innerHTML = '<div class="error">Некорректные ID пользователей</div>';
        return;
    }

    const result = await apiJson(`/admin/private-chat/${userId1}/${userId2}`);

    if (!result.ok || !result.data?.success) {
        chatViewContent.innerHTML = `<div class="error">Ошибка загрузки диалога: ${escapeHtml(result.error || result.data?.error || '')}</div>`;
        toast(result.error || 'Ошибка загрузки диалога', 'error');
        return;
    }

    const messages = Array.isArray(result.data.messages) ? result.data.messages : [];

    let html = `
        <div class="chat-view-container">
            <div class="chat-view-header">
                <h2>💬 ${escapeHtml(userName1)} ↔ ${escapeHtml(userName2)}</h2>
                <div>
                    <span style="color:#888;font-size:0.9rem;margin-right:15px;">${messages.length} сообщений</span>
                    <button class="btn btn-delete-chat" id="btn-delete-chat">🗑 Удалить весь диалог</button>
                </div>
            </div>
    `;

    if (messages.length === 0) {
        html += '<div class="empty">Сообщений не найдено</div>';
    } else {
        html += '<div class="chat-messages-view">';
        messages.forEach(msg => {
            const isSender1 = String(msg.sender_id).toLowerCase() === String(userId1).toLowerCase();
            const senderClass = isSender1 ? 'sender-1' : 'sender-2';
            const deletedClass = msg.is_deleted ? 'deleted' : '';
            const senderName = isSender1 ? userName1 : userName2;
            const time = formatDateTime(msg.created_at);

            html += `
                <div class="chat-message-item ${senderClass} ${deletedClass}">
                    <div class="message-meta">
                        <strong>${escapeHtml(senderName)}</strong> · ${escapeHtml(time)}
                        ${msg.is_deleted ? '· [Удалено]' : ''}
                    </div>
                    <div class="message-text">${escapeHtml(msg.text || '(нет текста)')}</div>
                    ${msg.image_url ? `<img src="${escapeHtml(msg.image_url)}" class="message-image" alt="Изображение" loading="lazy">` : ''}
                </div>
            `;
        });
        html += '</div>';
    }

    html += '</div>';
    chatViewContent.innerHTML = html;

    const deleteBtn = document.getElementById('btn-delete-chat');
    if (deleteBtn) deleteBtn.addEventListener('click', deleteChat);
}

async function deleteChat() {
    const ok = await confirmDialog(
        `⚠️ Удалить ВСЕ сообщения между ${userName1} и ${userName2}? Необратимо!`,
        {
            title: 'Удаление диалога',
            confirmText: 'Удалить',
            danger: true,
        }
    );
    if (!ok) return;

    const result = await apiJson(`/admin/delete-chat/${userId1}/${userId2}`, {
        method: 'POST',
    });

    if (result.ok) {
        toast(`✅ Удалено ${result.data?.deleted ?? 0} сообщений`, 'success');
        loadChat();
    } else {
        toast(result.error || 'Ошибка удаления', 'error');
    }
}

loadChat();