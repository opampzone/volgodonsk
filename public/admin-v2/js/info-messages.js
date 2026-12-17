// public/admin-v2/js/info-messages.js
import { apiJson, requireAdmin, escapeHtml, toast } from './admin-common.js';

requireAdmin();

const formsContainer = document.getElementById('forms-container');

const chatTypes = {
    general: { title: '📢 Общий чат', icon: '📣' },
    private: { title: '💬 Личные чаты', icon: '🔒' },
};

async function loadAndRender() {
    const result = await apiJson('/admin/info-messages');

    if (!result.ok || !result.data?.success) {
        formsContainer.innerHTML = `<div class="error">Ошибка загрузки: ${escapeHtml(result.error || result.data?.error || '')}</div>`;
        toast(result.error || 'Ошибка загрузки', 'error');
        return;
    }

    const messages = result.data.messages || [];

    formsContainer.innerHTML = Object.entries(chatTypes).map(([type, info]) => {
        const msg = messages.find(m => m.chat_type === type);
        const text = msg ? msg.message_text : '';
        const isActive = msg ? msg.is_active : true;

        return `
            <div class="info-form-card">
                <h3>${escapeHtml(info.icon)} ${escapeHtml(info.title)}</h3>
                <textarea id="text-${escapeHtml(type)}" class="info-textarea" placeholder="Текст сообщения (пусто = отключено)">${escapeHtml(text)}</textarea>
                <div class="info-form-controls">
                    <label class="switch">
                        <input type="checkbox" id="active-${escapeHtml(type)}" ${isActive ? 'checked' : ''}>
                        <span class="slider"></span>
                    </label>
                    <span class="switch-label">Активно</span>
                    <button class="btn btn-save" data-type="${escapeHtml(type)}">💾 Сохранить</button>
                </div>
                <div id="status-${escapeHtml(type)}" class="save-status"></div>
            </div>
        `;
    }).join('');
}

formsContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-save');
    if (btn) saveMessage(btn);
});

async function saveMessage(btn) {
    const chatType = btn.dataset.type;
    const textEl = document.getElementById(`text-${chatType}`);
    const activeEl = document.getElementById(`active-${chatType}`);
    const statusEl = document.getElementById(`status-${chatType}`);

    if (!textEl || !activeEl || !statusEl) return;

    btn.disabled = true;
    const result = await apiJson('/admin/info-messages', {
        method: 'POST',
        body: JSON.stringify({
            chatType,
            messageText: textEl.value.trim(),
            isActive: activeEl.checked,
        }),
    });
    btn.disabled = false;

    if (result.ok) {
        statusEl.textContent = '✅ Сохранено';
        statusEl.className = 'save-status success';
        toast('Сообщение сохранено', 'success');
        setTimeout(() => {
            statusEl.textContent = '';
            statusEl.className = 'save-status';
        }, 2000);
    } else {
        statusEl.textContent = '❌ ' + (result.error || 'Ошибка');
        statusEl.className = 'save-status error';
        toast(result.error || 'Ошибка сохранения', 'error');
    }
}

loadAndRender();