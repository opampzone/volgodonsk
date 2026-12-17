// public/js/club.js
import { apiFetch } from '../chat_js/auth.js';

// ===== Утилиты =====
function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// ===== 1. Проверка авторизации =====
const userStr = localStorage.getItem('volg_user');
if (!userStr) {
    window.location.href = '/volgodonsk/login.html';
    throw new Error('no auth');
}
let user;
try { user = JSON.parse(userStr); }
catch (e) {
    localStorage.removeItem('volg_user');
    window.location.href = '/volgodonsk/login.html';
    throw new Error('bad user data');
}

// ===== 2. Выход =====
const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        try { await apiFetch('/logout', { method: 'POST' }); } catch (e) {}
        localStorage.removeItem('volg_user');
        localStorage.removeItem('volg_token');
        window.location.href = '/volgodonsk/';
    });
}

// ===== 3. Поиск компонентов (в новой вкладке) =====
const searchName = document.getElementById('searchName');
const searchCategory = document.getElementById('searchCategory');
const searchBtn = document.getElementById('searchBtn');

function openSearchInNewTab() {
    const nameQuery = searchName.value.trim();
    const categoryQuery = searchCategory.value;
    const params = new URLSearchParams();
    if (nameQuery) params.set('name', nameQuery);
    if (categoryQuery) params.set('category', categoryQuery);
    const query = params.toString();
    window.open(`/volgodonsk/search-results.html${query ? '?' + query : ''}`, '_blank');
}

searchBtn.addEventListener('click', openSearchInNewTab);
searchName.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') openSearchInNewTab();
});

// ===== Загрузка участников клуба =====
const membersContainer = document.getElementById('membersContainer');

async function loadMembers() {
    if (!membersContainer) return;
    membersContainer.innerHTML = '<div class="loading">Загрузка участников...</div>';
    try {
        const res = await apiFetch('/club/members');
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'Ошибка сервера');
        renderMembers(data.members);
    } catch (err) {
        membersContainer.innerHTML = `<div class="empty-state">❌ Ошибка загрузки: ${escapeHtml(err.message)}</div>`;
    }
}

function renderMembers(members) {
    if (!membersContainer) return;
    if (!members || members.length === 0) {
        membersContainer.innerHTML = '<div class="empty-state">👥 Пока нет участников</div>';
        return;
    }

    const roleNames = {
        'professional': 'Профессионал',
        'repairman': 'Ремонтник',
        'hobby': 'Хобби',
        'seller': 'Продавец'
    };

    // Исключаем текущего пользователя
    const filtered = members.filter(m => String(m.id) !== String(user.id));

    if (filtered.length === 0) {
        membersContainer.innerHTML = '<div class="empty-state">👥 В клубе пока нет других участников</div>';
        return;
    }

    membersContainer.innerHTML = filtered.map(member => {
        const rolesRu = (member.roles || []).map(r => roleNames[r] || r).join(', ') || 'Не указаны';
        const hasInterests = member.interests && member.interests.trim().length > 0;
        const hasSuggestions = member.suggestions && member.suggestions.trim().length > 0;
        const componentsCount = parseInt(member.components_count) || 0;
        const hasComponents = componentsCount > 0;

        return `
        <div class="member-card">
            <div class="member-header">
                <div class="member-name">${escapeHtml(member.full_name)}</div>
                <div class="member-roles">${escapeHtml(rolesRu)}</div>
            </div>
            <div class="member-location">📍 ${escapeHtml(member.location || 'Город не указан')}</div>

            ${hasInterests || hasSuggestions ? `
            <details class="member-interests">
                <summary>💡 Область интересов и предложений</summary>
                <div class="interests-content">
                    ${hasInterests ? `<div class="interest-item"><strong>Интересы:</strong> ${escapeHtml(member.interests)}</div>` : ''}
                    ${hasSuggestions ? `<div class="interest-item"><strong>Предложения:</strong> ${escapeHtml(member.suggestions)}</div>` : ''}
                </div>
            </details>
            ` : '<div class="no-interests">Интересы не указаны</div>'}

            <div class="member-actions">
                ${hasComponents ? `<a href="/volgodonsk/price-list.html?user=${member.id}" class="btn-action btn-price" target="_blank">📦 Прайс-лист (${componentsCount})</a>` : ''}
                <a href="/volgodonsk/chat.html?user=${member.id}" class="btn-action btn-chat">💬 Написать</a>
            </div>
        </div>
        `;
    }).join('');
}
// ===== QR-код для смартфона =====
const qrBtn = document.getElementById('qrBtn');
const qrModal = document.getElementById('qrModal');
const qrClose = document.getElementById('qrClose');
const qrCodeContainer = document.getElementById('qrCode');
let qrGenerated = false;

if (qrBtn && qrModal) {
    qrBtn.addEventListener('click', () => {
        qrModal.classList.remove('hidden');
        // Генерируем QR только при первом открытии
        if (!qrGenerated && qrCodeContainer) {
            qrCodeContainer.innerHTML = '';
            new QRCode(qrCodeContainer, {
                text: 'https://elplus7.ru/volgodonsk/club.html',
                width: 220,
                height: 220,
                colorDark: '#ffffff',
                colorLight: '#1e1e24',
                correctLevel: QRCode.CorrectLevel.M
            });
            qrGenerated = true;
        }
    });
}

if (qrClose && qrModal) {
    qrClose.addEventListener('click', () => qrModal.classList.add('hidden'));
}

// Закрытие по клику вне модалки
if (qrModal) {
    qrModal.addEventListener('click', (e) => {
        if (e.target === qrModal) qrModal.classList.add('hidden');
    });
}
loadMembers();