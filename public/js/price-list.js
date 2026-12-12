// public/js/price-list.js
console.log('🚀 price-list.js загружен');

// ===== Утилиты =====
async function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const resp = await fetch(url, { ...options, headers, credentials: 'same-origin' });
  if (resp.status === 401) {
    localStorage.removeItem('volg_user');
    localStorage.removeItem('volg_token');
    window.location.href = '/volgodonsk/login.html';
    throw new Error('Unauthorized');
  }
  return resp;
}

function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function debounce(fn, delay = 250) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

function formatPrice(num) {
  return Number(num).toLocaleString('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function copyToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text);
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
  return Promise.resolve();
}

// ===== Состояние =====
let allComponents = [];
let filteredComponents = [];
let sortField = 'name';
let sortDir = 1;

// ===== Инициализация =====
document.addEventListener('DOMContentLoaded', () => {
  console.log('📄 DOM загружен, инициализация просмотра прайс-листа...');

  // 1. Проверка авторизации
  const userStr = localStorage.getItem('volg_user');
  if (!userStr) {
    console.warn('⚠️ Пользователь не найден, редирект на вход');
    window.location.href = '/volgodonsk/login.html';
    return;
  }
  let user;
  try { user = JSON.parse(userStr); }
  catch (e) {
    console.error('❌ Данные пользователя повреждены');
    localStorage.removeItem('volg_user');
    window.location.href = '/volgodonsk/login.html';
    return;
  }
  console.log('✅ Пользователь авторизован:', user.login);

  // 2. Кнопка выхода
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      try { await apiFetch('/api/volgodonsk/logout', { method: 'POST' }); } catch (e) {}
      localStorage.removeItem('volg_user');
      localStorage.removeItem('volg_token');
      window.location.href = '/volgodonsk/';
    });
  }

  // 3. Загрузка компонентов
  loadUserComponents(user.id);

  // 4. Поиск с debounce
  const componentSearch = document.getElementById('componentSearch');
  if (componentSearch) {
    componentSearch.addEventListener('input', debounce(() => applyFilters(), 200));
  }

  // 5. Фильтр по категории
  const categoryFilter = document.getElementById('categoryFilter');
  if (categoryFilter) {
    categoryFilter.addEventListener('change', () => applyFilters());
  }

  // 6. Кнопка копирования
  const copyBtn = document.getElementById('copyBtn');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      if (filteredComponents.length === 0) return;
      const text = filteredComponents.map(it =>
        `${it.name}\t${it.category}\t${it.qty}\t${it.price}\t${it.condition}`
      ).join('\n');
      try {
        await copyToClipboard(text);
        const saveStatus = document.getElementById('saveStatus');
        if (saveStatus) {
          saveStatus.className = 'status success';
          saveStatus.textContent = `Скопировано ${filteredComponents.length} строк в буфер обмена`;
          setTimeout(() => { saveStatus.style.display = 'none'; }, 3000);
        }
      } catch (e) {
        const saveStatus = document.getElementById('saveStatus');
        if (saveStatus) { saveStatus.className = 'status error'; saveStatus.textContent = '❌ Не удалось скопировать'; }
      }
    });
  }

  // 7. Кнопка экспорта CSV
  const exportBtn = document.getElementById('exportBtn');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      if (filteredComponents.length === 0) return;
      const header = 'Название,Категория,Количество,Цена,Состояние,Описание\n';
      const rows = filteredComponents.map(it =>
        `"${it.name}","${it.category}",${it.qty},${it.price},"${it.condition}","${it.description}"`
      ).join('\n');
      const blob = new Blob(['\ufeff' + header + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `price-list-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }
});

// ===== Загрузка компонентов =====
async function loadUserComponents(userId) {
  const componentsList = document.getElementById('componentsList');
  if (!componentsList) return;

  componentsList.innerHTML = '<div class="empty-message">⏳ Загрузка...</div>';

  try {
    const res = await apiFetch(`/api/volgodonsk/components/user/${userId}`);
    const result = await res.json();
    if (!result.success) throw new Error(result.error);
    allComponents = result.items || [];
    applyFilters();
  } catch (err) {
    componentsList.innerHTML = `<div class="empty-message" style="color:#ff5252;">❌ Ошибка загрузки: ${err.message}</div>`;
  }
}

// ===== Применение фильтров и сортировки =====
function applyFilters() {
  const componentSearch = document.getElementById('componentSearch');
  const categoryFilter = document.getElementById('categoryFilter');
  const query = (componentSearch?.value || '').toLowerCase().trim();
  const category = categoryFilter?.value || '';

  filteredComponents = allComponents.filter(item => {
    const matchName = !query || item.name.toLowerCase().includes(query);
    const matchCat = !category || item.category === category;
    return matchName && matchCat;
  });

  // Сортировка
  filteredComponents.sort((a, b) => {
    const va = a[sortField];
    const vb = b[sortField];
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * sortDir;
    return String(va || '').localeCompare(String(vb || '')) * sortDir;
  });

  renderComponentsList(filteredComponents);
}

// ===== Рендер списка =====
function renderComponentsList(items) {
  const componentsList = document.getElementById('componentsList');
  const componentsCount = document.getElementById('componentsCount');
  const categoryFilter = document.getElementById('categoryFilter');

  if (!componentsList) return;

  if (items.length === 0) {
    componentsList.innerHTML = '<div class="empty-message">📭 Компоненты не найдены</div>';
    if (componentsCount) componentsCount.textContent = '0';
    return;
  }

  // Статистика
  const totalQty = items.reduce((sum, it) => sum + (it.qty || 0), 0);
  const totalPrice = items.reduce((sum, it) => sum + ((it.qty || 0) * (it.price || 0)), 0);
  const categories = new Set(items.map(it => it.category).filter(Boolean));

  if (componentsCount) {
    componentsCount.textContent = `${items.length} из ${allComponents.length}`;
  }

  // Обновляем фильтр категорий
  if (categoryFilter) {
    const currentVal = categoryFilter.value;
    categoryFilter.innerHTML = '<option value="">Все категории</option>' +
      Array.from(categories).sort().map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    categoryFilter.value = currentVal;
  }

  // Рендер карточек
  componentsList.innerHTML = items.map(item => `
    <div class="component-item" data-id="${item.id}">
      <div class="edit-row">
        <div>
          <span class="cell-label">Наименование</span>
          <div class="readonly-cell">${escapeHtml(item.name)}</div>
        </div>
        <div>
          <span class="cell-label">Категория</span>
          <div class="readonly-cell">${escapeHtml(item.category)}</div>
        </div>
        <div>
          <span class="cell-label">Кол-во</span>
          <div class="readonly-cell number">${item.qty}</div>
        </div>
        <div>
          <span class="cell-label">Цена (₽)</span>
          <div class="readonly-cell number">${formatPrice(item.price)}</div>
        </div>
        <div>
          <span class="cell-label">Сумма</span>
          <div class="readonly-cell number highlight">${formatPrice(item.qty * item.price)}</div>
        </div>
      </div>
      <div class="item-footer">
        <span class="cell-label">Состояние: <strong>${escapeHtml(item.condition)}</strong></span>
        ${item.description ? `<span class="cell-label" style="margin-left:15px;">Описание: ${escapeHtml(item.description)}</span>` : ''}
      </div>
    </div>
  `).join('');

  // Сводка внизу
  const summary = document.createElement('div');
  summary.className = 'price-summary';
  summary.innerHTML = `
    <div><strong>Показано:</strong> ${items.length} из ${allComponents.length}</div>
    <div><strong>Общее кол-во:</strong> ${totalQty} шт.</div>
    <div><strong>Общая сумма:</strong> ${formatPrice(totalPrice)} ₽</div>
    <div><strong>Категорий:</strong> ${categories.size}</div>
  `;
  componentsList.appendChild(summary);
}