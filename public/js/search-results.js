// public/js/search-results.js
import { apiFetch } from '../chat_js/auth.js';

function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

const resultsContainer = document.getElementById('resultsContainer');
const params = new URLSearchParams(window.location.search);
const nameQuery = params.get('name') || '';
const categoryQuery = params.get('category') || '';

async function loadResults() {
    resultsContainer.innerHTML = '<div class="loading">Загрузка результатов...</div>';

    const searchParams = new URLSearchParams();
    if (nameQuery) searchParams.set('name', nameQuery);
    if (categoryQuery) searchParams.set('category', categoryQuery);
    const query = searchParams.toString();

    try {
        // ВАЖНО: без префикса /api/volgodonsk — apiFetch добавит его сам
        const res = await apiFetch(`/components/search${query ? '?' + query : ''}`);
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'Ошибка сервера');
        renderResults(data.items);
    } catch (err) {
        resultsContainer.innerHTML = `<div class="empty-state">❌ Ошибка загрузки: ${escapeHtml(err.message)}</div>`;
    }
}

function renderResults(items) {
    if (!items || items.length === 0) {
        resultsContainer.innerHTML = '<div class="empty-state">📭 Компоненты не найдены. Попробуйте изменить запрос.</div>';
        return;
    }

    resultsContainer.innerHTML = `
        <div class="search-info">Найдено: ${items.length} компонент(ов)</div>
        ${items.map(item => {
            const contactRaw = String(item.contact || '');
            let telegramLink = '';
            const tgMatch = contactRaw.match(/^@([a-zA-Z0-9_]{4,32})$/);
            if (tgMatch) {
                const tgUser = encodeURIComponent(tgMatch[1]);
                telegramLink = `<a href="https://t.me/${tgUser}" class="contact-link" target="_blank" rel="noopener noreferrer">Telegram</a>`;
            }

            let phoneHtml = escapeHtml(contactRaw);
            if (/^\+?\d[\d\s\-()]{5,}$/.test(contactRaw)) {
                const digits = contactRaw.replace(/\D/g, '');
                phoneHtml = `<a href="tel:${encodeURIComponent(digits)}" class="contact-link">${escapeHtml(contactRaw)}</a>`;
            }

            return `
            <div class="member-card">
                <div class="member-header">
                    <div class="member-name">${escapeHtml(item.name)}</div>
                    <div class="member-roles">${escapeHtml(item.category)}</div>
                </div>
                <div class="member-location">
                    👤 ${escapeHtml(item.owner_name)} (${escapeHtml(item.city)})
                </div>
                <div class="interests-content">
                    <div class="interest-item"><strong>Количество:</strong> ${Number(item.qty) || 0} шт.</div>
                    <div class="interest-item"><strong>Цена:</strong> ${Number(item.price) > 0 ? Number(item.price) + ' ₽' : 'Договорная'}</div>
                    <div class="interest-item"><strong>Состояние:</strong> ${escapeHtml(item.condition)}</div>
                    ${item.description ? `<div class="interest-item"><strong>Описание:</strong> ${escapeHtml(item.description)}</div>` : ''}
                </div>
                <div class="member-actions">
                    <div class="seller-contact">
                        📞 Контакт: ${phoneHtml}
                        ${telegramLink ? `| ${telegramLink}` : ''}
                    </div>
                </div>
            </div>
            `;
        }).join('')}
    `;
}

loadResults();