// public/admin-v2/js/settings.js
import { apiJson, requireAdmin, escapeHtml, toast } from './admin-common.js';

requireAdmin();

const settingsContent = document.getElementById('settings-content');
const globalLoader = document.getElementById('global-loader');

const settingsConfig = {
    spam_timeout: { label: '⏱️ Антиспам (секунды)', description: 'Интервал между сообщениями', type: 'number', min: 1, max: 60, section: 'Модерация' },
    spam_threshold: { label: '🚨 Порог блокировки', description: 'Через сколько сообщений блокировать', type: 'number', min: 3, max: 20, section: 'Модерация' },
    spam_block_duration: { label: '⏸️ Время блокировки (сек)', description: 'На сколько секунд блокировать', type: 'number', min: 10, max: 300, section: 'Модерация' },
    suspicious_threshold: { label: '⚠️ Порог подозрительности', description: 'Сколько сообщений считать подозрительным', type: 'number', min: 10, max: 200, section: 'Подозрительные' },
    suspicious_timeframe: { label: '⏰ Временной интервал (мин)', description: 'За какой период считать', type: 'number', min: 5, max: 120, section: 'Подозрительные' },
    max_file_size_mb: { label: '📎 Максимальный размер файла (МБ)', description: 'Ограничение размера загружаемых файлов', type: 'number', min: 1, max: 10, section: 'Медиа' },
    image_resize_width: { label: '🖼️ Ширина изображений (px)', description: 'Максимальная ширина после сжатия', type: 'number', min: 400, max: 1920, section: 'Медиа' },
    image_quality: { label: '🎨 Качество сжатия (%)', description: 'Качество WebP', type: 'number', min: 50, max: 100, section: 'Медиа' },
    history_limit: { label: '📜 История (сообщений)', description: 'Сколько сообщений загружается', type: 'number', min: 10, max: 200, section: 'Чат' },
    max_message_length: { label: '📝 Максимальная длина сообщения', description: 'Лимит символов', type: 'number', min: 100, max: 10000, section: 'Чат' },
    maintenance_mode: { label: '🔧 Режим обслуживания', description: 'Закрыть чат для всех', type: 'toggle', section: 'Система' },
    registration_open: { label: '📝 Регистрация открыта', description: 'Разрешить новую регистрацию', type: 'toggle', section: 'Система' },
    chat_title: { label: '💬 Название общего чата', description: 'Отображаемое название', type: 'text', section: 'Чат' },
    chat_description: { label: '📄 Описание чата', description: 'Краткое описание', type: 'textarea', section: 'Чат' }
};

/** Исходные значения для кнопки «Отмена» */
const originalValues = {};

function clearStatus(statusEl) {
    if (!statusEl) return;
    statusEl.textContent = '';
    statusEl.className = 'save-status';
}

// --- Загрузка ---

async function loadSettings() {
    globalLoader.classList.add('active');
    settingsContent.innerHTML = '<div class="loading">Загрузка настроек...</div>';

    const result = await apiJson('/admin/settings');
    globalLoader.classList.remove('active');

    if (!result.ok) {
        settingsContent.innerHTML = `<div class="error">Ошибка загрузки: ${escapeHtml(result.error)}</div>`;
        toast(`Не удалось загрузить настройки: ${result.error}`, 'error');
        return;
    }

    const data = result.data;
    if (!data.success) {
        settingsContent.innerHTML = '<div class="error">Ошибка загрузки настроек. Обновите страницу.</div>';
        return;
    }

    const sections = {};
    Object.entries(data.settings || {}).forEach(([key, info]) => {
        const config = settingsConfig[key] || { label: key, section: 'Другое' };
        if (!sections[config.section]) sections[config.section] = [];
        sections[config.section].push({ key, ...info, config });
        originalValues[key] = info.value;
    });

    renderSettings(sections);
}

// --- Рендеринг ---

function renderSettings(sections) {
    let html = '';
    Object.entries(sections).forEach(([section, list]) => {
        html += `<div class="settings-section"><h3>${escapeHtml(section)}</h3>`;
        list.forEach(s => { html += renderSettingItem(s); });
        html += '</div>';
    });
    settingsContent.innerHTML = html;
}

function renderSettingItem(s) {
    const key = escapeHtml(s.key);
    const value = escapeHtml(String(s.value ?? ''));
    const label = escapeHtml(s.config.label);
    const desc = escapeHtml(s.config.description || s.description || '');
    let control = '';

    if (s.config.type === 'toggle') {
        const checked = String(s.value) === 'true' ? 'checked' : '';
        control = `
            <div class="toggle-switch-wrapper">
                <label class="toggle-switch">
                    <input type="checkbox" id="setting-${key}" data-save-key="${key}" ${checked} role="switch">
                    <span class="toggle-slider"></span>
                </label>
                <span id="status-${key}" class="save-status" aria-live="polite"></span>
            </div>`;
    } else if (s.config.type === 'textarea') {
        control = `
            <div class="setting-control">
                <textarea id="setting-${key}" class="setting-input setting-textarea" rows="3">${value}</textarea>
                <button class="btn-save" data-save-key="${key}">💾 Сохранить</button>
                <button class="btn-cancel" data-cancel-key="${key}" style="display:none;">↩ Отмена</button>
                <span id="status-${key}" class="save-status" aria-live="polite"></span>
            </div>`;
    } else {
        const inputType = escapeHtml(s.config.type || 'text');
        const minAttr = s.config.min !== undefined ? `min="${escapeHtml(String(s.config.min))}"` : '';
        const maxAttr = s.config.max !== undefined ? `max="${escapeHtml(String(s.config.max))}"` : '';
        control = `
            <div class="setting-control">
                <input type="${inputType}" id="setting-${key}" class="setting-input" value="${value}" ${minAttr} ${maxAttr}>
                <button class="btn-save" data-save-key="${key}">💾 Сохранить</button>
                <button class="btn-cancel" data-cancel-key="${key}" style="display:none;">↩ Отмена</button>
                <span id="status-${key}" class="save-status" aria-live="polite"></span>
            </div>`;
    }

    return `
        <div class="setting-item">
            <div class="setting-info">
                <label for="setting-${key}" class="setting-label">${label}</label>
                <div class="setting-description">${desc}</div>
            </div>
            ${control}
        </div>`;
}

// --- Обработчики ---

function attachEventListeners() {
    // Один click-обработчик вместо двух: save + cancel
    settingsContent.addEventListener('click', (e) => {
        const saveBtn = e.target.closest('[data-save-key]');
        if (saveBtn) {
            saveSetting(saveBtn.dataset.saveKey, saveBtn);
            return;
        }

        const cancelBtn = e.target.closest('[data-cancel-key]');
        if (cancelBtn) {
            const key = cancelBtn.dataset.cancelKey;
            const input = document.getElementById(`setting-${key}`);
            if (input) {
                if (input.type === 'checkbox') {
                    input.checked = originalValues[key] === 'true';
                } else {
                    input.value = originalValues[key] ?? '';
                }
                cancelBtn.style.display = 'none';
            }
            return;
        }
    });

    // Отслеживание изменений — показываем кнопку «Отмена»
    settingsContent.addEventListener('input', (e) => {
        const target = e.target;
        if (!target.matches('input, textarea')) return;

        const key = target.id.replace('setting-', '');
        const card = target.closest('.setting-item');
        if (!card) return;

        const cancelBtn = card.querySelector(`[data-cancel-key="${key}"]`);
        const saveBtn = card.querySelector(`[data-save-key="${key}"]`);

        if (cancelBtn && saveBtn) {
            const isToggle = target.type === 'checkbox';
            const currentValue = isToggle ? String(target.checked) : target.value;
            const isChanged = currentValue !== String(originalValues[key] ?? '');
            cancelBtn.style.display = isChanged ? 'inline-flex' : 'none';
            saveBtn.disabled = !isChanged;
        }
    });

    // Toggle не шлёт input — только change
    settingsContent.addEventListener('change', (e) => {
        if (e.target.type !== 'checkbox') return;
        const key = e.target.id.replace('setting-', '');
        const isChanged = String(e.target.checked) !== String(originalValues[key] ?? '');
        const statusEl = document.getElementById(`status-${key}`);
        if (isChanged && statusEl) {
            clearStatus(statusEl);
        }
    });
}

async function saveSetting(key, btnEl) {
    const statusEl = document.getElementById(`status-${key}`);
    const inputEl = document.getElementById(`setting-${key}`);
    const card = btnEl.closest('.setting-item');
    const cancelBtn = card?.querySelector(`[data-cancel-key="${key}"]`);
    const toggleWrapper = btnEl.closest('.toggle-switch-wrapper');

    const isToggle = btnEl.tagName === 'INPUT';

    btnEl.disabled = true;
    if (toggleWrapper) {
        toggleWrapper.style.opacity = '0.5';
    } else {
        btnEl.textContent = '⏳...';
    }
    clearStatus(statusEl);

    if (inputEl && inputEl.checkValidity && !inputEl.checkValidity()) {
        statusEl.textContent = '❌ Проверьте данные';
        statusEl.className = 'save-status error';
        btnEl.disabled = false;
        if (toggleWrapper) toggleWrapper.style.opacity = '1';
        else btnEl.textContent = '💾 Сохранить';
        return;
    }

    const value = isToggle
        ? (inputEl ? inputEl.checked : false)
        : (inputEl ? inputEl.value : '');

    const result = await apiJson('/admin/settings', {
        method: 'POST',
        body: JSON.stringify({ key, value })
    });

    if (result.ok && result.data.success) {
        statusEl.textContent = '✅ Сохранено';
        statusEl.className = 'save-status success';
        originalValues[key] = value;
        if (cancelBtn) cancelBtn.style.display = 'none';
    } else {
        const errMsg = result.error || result.data?.error || 'Ошибка сохранения';
        statusEl.textContent = '❌ Ошибка';
        statusEl.className = 'save-status error';
        toast(errMsg, 'error');
    }

    setTimeout(() => {
        clearStatus(statusEl);
        btnEl.disabled = false;
        if (toggleWrapper) {
            toggleWrapper.style.opacity = '1';
        } else {
            btnEl.textContent = '💾 Сохранить';
        }
    }, 2000);
}

// --- Старт ---

attachEventListeners();
loadSettings();