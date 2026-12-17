// public/js/dashboard.js
console.log('🚀 dashboard.js загружен');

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

// Показать/скрыть пароль
function togglePassword(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  if (input.type === 'password') {
    input.type = 'text';
    btn.textContent = '🙈';
    btn.setAttribute('aria-label', 'Скрыть пароль');
  } else {
    input.type = 'password';
    btn.textContent = '👁️';
    btn.setAttribute('aria-label', 'Показать пароль');
  }
}

// Привязка кнопок-глаз (без onclick в HTML)
document.querySelectorAll('.btn-eye[data-input]').forEach((btn) => {
  btn.addEventListener('click', () => togglePassword(btn.dataset.input, btn));
});

// Раскрытие/сворачивание блоков
function toggleDashboardBlock(headerElement) {
  headerElement.parentElement.classList.toggle('active');
}

document.querySelectorAll('[data-toggle-block]').forEach((el) => {
  el.addEventListener('click', () => toggleDashboardBlock(el));
});

// Загрузка интересов из БД
async function loadInterests() {
  try {
    const response = await fetch('/api/volgodonsk/user/interests', {
      method: 'GET',
      credentials: 'include'
    });
    if (!response.ok) return;
    const result = await response.json();
    if (result.success) {
      const i = document.getElementById('interests-input');
      const s = document.getElementById('suggestions-input');
      if (i) i.value = result.interests || '';
      if (s) s.value = result.suggestions || '';
    }
  } catch (e) { console.error('Load interests:', e); }
}

// Сохранение интересов в БД
async function saveInterests() {
  const btn = document.getElementById('save-interests-btn');
  const status = document.getElementById('interests-status');
  const i = document.getElementById('interests-input');
  const s = document.getElementById('suggestions-input');
  if (!btn || !i || !s) return;

  btn.disabled = true;
  btn.textContent = '⏳ Сохранение...';
  status.className = 'interests-status';
  status.style.display = 'none';

  try {
    const response = await fetch('/api/volgodonsk/user/interests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ interests: i.value, suggestions: s.value })
    });
    const result = await response.json();
    if (result.success) {
      status.className = 'interests-status success';
      status.textContent = result.message || 'Сохранено';
    } else {
      status.className = 'interests-status error';
      status.textContent = '❌ ' + (result.error || 'Ошибка');
    }
  } catch (e) {
    status.className = 'interests-status error';
    status.textContent = '❌ Ошибка сети';
  } finally {
    setTimeout(() => {
      btn.disabled = false;
      btn.textContent = '💾 Сохранить изменения';
    }, 1500);
    setTimeout(() => {
      if (status.classList.contains('success')) status.style.display = 'none';
    }, 4000);
  }
}

const saveInterestsBtn = document.getElementById('save-interests-btn');
if (saveInterestsBtn) {
  saveInterestsBtn.addEventListener('click', saveInterests);
}

// ===== Инициализация =====
document.addEventListener('DOMContentLoaded', () => {
  console.log('📄 DOM загружен, начинаем инициализацию...');

  // 1. Авторизация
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

  // 2. Заполнение профиля
  const elName = document.getElementById('userName');
  if (elName) elName.textContent = user.full_name || 'Имя не указано';
  const elRoles = document.getElementById('userRoles');
  const roleNames = { 'professional': 'Профессионал', 'repairman': 'Ремонтник', 'hobby': 'Хобби', 'seller': 'Продавец' };
  const rolesRu = (user.roles || []).map(r => roleNames[r] || r);
  if (elRoles) elRoles.textContent = rolesRu.join(', ') || 'Не указаны';
  const elLocation = document.getElementById('userLocation');
  if (elLocation) elLocation.textContent = user.location || 'Не указан';

  // Заполняем форму редактирования
  const editEmail = document.getElementById('editEmail');
  if (editEmail) editEmail.value = user.email || '';
  const editPhone = document.getElementById('editPhone');
  if (editPhone) editPhone.value = user.phone || '';
  const editTelegram = document.getElementById('editTelegram');
  if (editTelegram) editTelegram.value = user.telegram || '';

  // 3. Показываем контент
  const dashboardContent = document.getElementById('dashboardContent');
  if (dashboardContent) {
    dashboardContent.classList.remove('hidden');
    console.log('✅ Интерфейс отображён');
  }

  // 4. Выход
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      try { await apiFetch('/api/volgodonsk/logout', { method: 'POST' }); } catch (e) {}
      localStorage.removeItem('volg_user');
      localStorage.removeItem('volg_token');
      window.location.href = '/volgodonsk/';
    });
  }

  // 5. Обновление контактов
  const updateForm = document.getElementById('updateForm');
  const updateStatus = document.getElementById('updateStatus');
  if (updateForm) {
    updateForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = updateForm.querySelector('.btn-save');
      btn.disabled = true;
      btn.textContent = '⏳ Сохранение...';
      updateStatus.className = 'status';
      updateStatus.textContent = '';
      try {
        const res = await apiFetch('/api/volgodonsk/user/update', {
          method: 'POST',
          body: JSON.stringify({
            email: document.getElementById('editEmail').value.trim(),
            phone: document.getElementById('editPhone').value.trim(),
            telegram: document.getElementById('editTelegram').value.trim()
          })
        });
        const result = await res.json();
        if (result.success) {
          updateStatus.className = 'status success';
          updateStatus.textContent = result.message;
          const updatedUser = { ...user, ...result.user };
          localStorage.setItem('volg_user', JSON.stringify(updatedUser));
        } else {
          updateStatus.className = 'status error';
          updateStatus.textContent = '❌ ' + result.error;
        }
      } catch (err) {
        updateStatus.className = 'status error';
        updateStatus.textContent = '❌ Ошибка сети: ' + err.message;
      } finally {
        btn.disabled = false;
        btn.textContent = '💾 Сохранить изменения';
      }
    });
  }

  // 6. Смена пароля
  const passwordForm = document.getElementById('passwordForm');
  const passwordStatus = document.getElementById('passwordStatus');
  if (passwordForm) {
    passwordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const currentPassword = document.getElementById('currentPassword').value;
      const newPassword = document.getElementById('newPassword').value;
      const confirmPassword = document.getElementById('confirmPassword').value;
      const btn = passwordForm.querySelector('.btn-save');
      if (newPassword !== confirmPassword) {
        passwordStatus.className = 'status error';
        passwordStatus.textContent = '❌ Новый пароль и подтверждение не совпадают';
        return;
      }
      if (newPassword.length < 8) {
        passwordStatus.className = 'status error';
        passwordStatus.textContent = '❌ Пароль должен быть не менее 8 символов';
        return;
      }
      btn.disabled = true;
      btn.textContent = '⏳ Смена пароля...';
      passwordStatus.className = 'status';
      passwordStatus.textContent = '';
      try {
        const res = await apiFetch('/api/volgodonsk/user/update', {
          method: 'POST',
          body: JSON.stringify({ currentPassword, newPassword })
        });
        const result = await res.json();
        if (result.success) {
          passwordStatus.className = 'status success';
          passwordStatus.textContent = result.message;
          passwordForm.reset();
        } else {
          passwordStatus.className = 'status error';
          passwordStatus.textContent = '❌ ' + result.error;
        }
      } catch (err) {
        passwordStatus.className = 'status error';
        passwordStatus.textContent = '❌ Ошибка сети: ' + err.message;
      } finally {
        btn.disabled = false;
        btn.textContent = '🔒 Сменить пароль';
      }
    });
  }

  // 7. Загрузка Excel
  initExcelUpload();

  // 7.5. Удаление всех компонентов
  initDeleteAll();

  // 8. Удаление аккаунта
  initDeleteAccount();

  // 9. Загрузка интересов
  loadInterests();
});

// ===== 7. Загрузка Excel =====
function initExcelUpload() {
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');
  const previewSection = document.getElementById('previewSection');
  const itemsCountSpan = document.getElementById('itemsCount');
  const uploadBtn = document.getElementById('uploadBtn');
  const uploadStatus = document.getElementById('uploadStatus');
  let parsedItems = [];

  if (dropZone && fileInput) {
    dropZone.addEventListener('click', () => fileInput.click());
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.style.borderColor = '#4caf50'; });
    dropZone.addEventListener('dragleave', () => { dropZone.style.borderColor = '#444'; });
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.style.borderColor = '#444';
      if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener('change', (e) => {
      if (e.target.files.length) handleFile(e.target.files[0]);
    });
  }

  function resetState() {
    parsedItems = [];
    if (uploadStatus) { uploadStatus.className = 'status'; uploadStatus.textContent = ''; }
    if (previewSection) previewSection.classList.add('hidden');
    if (itemsCountSpan) itemsCountSpan.textContent = '0';
    if (uploadBtn) uploadBtn.disabled = true;
    if (fileInput) fileInput.value = '';
  }

function handleFile(file) {
  // 1. Проверка размера (10 МБ)
  const MAX_SIZE = 10 * 1024 * 1024;
  if (file.size > MAX_SIZE) {
    if (uploadStatus) {
      uploadStatus.className = 'status error';
      uploadStatus.textContent = `❌ Файл слишком большой: ${(file.size / 1024 / 1024).toFixed(1)} МБ. Максимум 10 МБ.`;
    }
    return;
  }

  // 2. Проверка расширения
  const allowedExts = ['.xlsx', '.xls', '.csv', '.ods'];
  const ext = '.' + file.name.split('.').pop().toLowerCase();
  if (!allowedExts.includes(ext)) {
    if (uploadStatus) {
      uploadStatus.className = 'status error';
      uploadStatus.textContent = `❌ Неподдерживаемый формат: ${ext}. Допустимы: .xlsx, .xls, .csv, .ods`;
    }
    return;
  }

  // 3. Чтение файла
  if (uploadStatus) { uploadStatus.className = 'status'; uploadStatus.textContent = 'Чтение файла...'; }
  const reader = new FileReader();

  reader.onerror = () => {
    if (uploadStatus) {
      uploadStatus.className = 'status error';
      uploadStatus.textContent = '❌ Не удалось прочитать файл';
    }
  };

  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });

      // 4. Ограничение 500 строк
      if (jsonData.length > 500) {
        if (uploadStatus) {
          uploadStatus.className = 'status error';
          uploadStatus.textContent = `❌ Слишком много строк: ${jsonData.length}. Максимум 500. Разделите файл на части.`;
        }
        if (previewSection) previewSection.classList.add('hidden');
        return;
      }

      parsedItems = jsonData.map(row => ({
        name: String(row['Название'] || row['name'] || '').trim(),
        category: String(row['Категория'] || row['category'] || 'Без категории').trim(),
        qty: parseInt(row['Количество'] || row['qty'] || 0) || 0,
        price: parseInt(row['Цена'] || row['price'] || 0) || 0,
        condition: String(row['Состояние'] || row['condition'] || 'Не указано').trim(),
        description: String(row['Описание'] || row['description'] || '').trim()
      })).filter(item => item.name.length > 0);

      if (parsedItems.length === 0) {
        if (uploadStatus) {
          uploadStatus.className = 'status error';
          uploadStatus.textContent = '❌ Не найдено ни одной строки с полем "Название"';
        }
        if (previewSection) previewSection.classList.add('hidden');
      } else {
        if (itemsCountSpan) itemsCountSpan.textContent = parsedItems.length;
        if (previewSection) previewSection.classList.remove('hidden');
        if (uploadStatus) { uploadStatus.className = 'status success'; uploadStatus.textContent = `Найдено ${parsedItems.length} товаров. Готово к загрузке.`; }
        if (uploadBtn) uploadBtn.disabled = false;
      }
    } catch (err) {
      console.error('❌ Ошибка парсинга:', err);
      if (uploadStatus) { uploadStatus.className = 'status error'; uploadStatus.textContent = '❌ Ошибка чтения: ' + err.message; }
    }
  };

  reader.readAsArrayBuffer(file);
}

  if (uploadBtn) {
    uploadBtn.addEventListener('click', async () => {
      if (parsedItems.length === 0) return;
      uploadBtn.disabled = true;
      uploadBtn.textContent = '⏳ Загрузка...';
      if (uploadStatus) { uploadStatus.className = 'status'; uploadStatus.textContent = 'Отправка на сервер...'; }
      try {
        const res = await apiFetch('/api/volgodonsk/components/upload', {
          method: 'POST',
          body: JSON.stringify({ items: parsedItems })
        });
        const result = await res.json();
        if (result.success) {
          if (uploadStatus) { uploadStatus.className = 'status success'; uploadStatus.textContent = result.message || ('Загружено ' + result.count + ' товаров'); }
          if (previewSection) previewSection.classList.add('hidden');
          if (fileInput) fileInput.value = '';
          parsedItems = [];
        } else {
          if (uploadStatus) { uploadStatus.className = 'status error'; uploadStatus.textContent = '❌ ' + result.error; }
        }
      } catch (err) {
        if (uploadStatus) { uploadStatus.className = 'status error'; uploadStatus.textContent = '❌ Ошибка сети: ' + err.message; }
      } finally {
        uploadBtn.disabled = false;
        uploadBtn.textContent = '✅ Загрузить на сервер';
      }
    });
  }
}

// ===== 7.5. Удаление всех компонентов =====
function initDeleteAll() {
  const deleteComponentsBtn = document.getElementById('deleteComponentsBtn');
  const deleteComponentsStatus = document.getElementById('deleteComponentsStatus');
  if (!deleteComponentsBtn) return;

  deleteComponentsBtn.addEventListener('click', async () => {
    if (!confirm('⚠️ Удалить ВСЕ ваши компоненты? Это действие нельзя отменить.')) return;
    deleteComponentsBtn.disabled = true;
    deleteComponentsBtn.textContent = '⏳ Удаление...';
    if (deleteComponentsStatus) { deleteComponentsStatus.className = 'status'; deleteComponentsStatus.textContent = ''; }
    try {
      const res = await apiFetch('/api/volgodonsk/components/delete', {
        method: 'POST',
        body: JSON.stringify({ deleteAll: true })
      });
      const result = await res.json();
      if (result.success) {
        if (deleteComponentsStatus) { deleteComponentsStatus.className = 'status success'; deleteComponentsStatus.textContent = result.message || 'Все компоненты удалены'; }
      } else {
        if (deleteComponentsStatus) { deleteComponentsStatus.className = 'status error'; deleteComponentsStatus.textContent = '❌ ' + result.error; }
      }
    } catch (err) {
      if (deleteComponentsStatus) { deleteComponentsStatus.className = 'status error'; deleteComponentsStatus.textContent = '❌ Ошибка сети: ' + err.message; }
    } finally {
      deleteComponentsBtn.disabled = false;
      deleteComponentsBtn.textContent = '🗑️ Удалить все мои компоненты';
    }
  });
}

// ===== 8. Удаление аккаунта =====
function initDeleteAccount() {
  const deleteAccountBtn = document.getElementById('deleteAccountBtn');
  const deleteModal = document.getElementById('deleteModal');
  const deleteForm = document.getElementById('deleteForm');
  const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
  const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
  const deletePassword = document.getElementById('deletePassword');
  const deleteStatus = document.getElementById('deleteStatus');

  // Защита от случайного submit формы по Enter в поле пароля
  if (deleteForm) {
    deleteForm.addEventListener('submit', (e) => e.preventDefault());
  }

  if (deleteAccountBtn && deleteModal) {
    deleteAccountBtn.addEventListener('click', () => deleteModal.classList.remove('hidden'));
  }
  if (cancelDeleteBtn && deleteModal) {
    cancelDeleteBtn.addEventListener('click', () => {
      deleteModal.classList.add('hidden');
      deletePassword.value = '';
      if (deleteStatus) deleteStatus.textContent = '';
    });
  }
  if (confirmDeleteBtn) {
    confirmDeleteBtn.addEventListener('click', async () => {
      const password = deletePassword.value;
      if (!password) {
        if (deleteStatus) { deleteStatus.className = 'status error'; deleteStatus.textContent = '❌ Введите пароль'; }
        return;
      }
      confirmDeleteBtn.disabled = true;
      confirmDeleteBtn.textContent = '⏳ Удаление...';
      if (deleteStatus) { deleteStatus.className = 'status'; deleteStatus.textContent = ''; }
      try {
        const res = await apiFetch('/api/volgodonsk/user/delete', {
          method: 'POST',
          body: JSON.stringify({ password })
        });
        const result = await res.json();
        if (result.success) {
          localStorage.removeItem('volg_user');
          localStorage.removeItem('volg_token');
          alert(result.message);
          window.location.href = '/volgodonsk/';
        } else {
          if (deleteStatus) { deleteStatus.className = 'status error'; deleteStatus.textContent = '❌ ' + result.error; }
          confirmDeleteBtn.disabled = false;
          confirmDeleteBtn.textContent = 'Да, удалить';
        }
      } catch (err) {
        if (deleteStatus) { deleteStatus.className = 'status error'; deleteStatus.textContent = '❌ Ошибка сети: ' + err.message; }
        confirmDeleteBtn.disabled = false;
        confirmDeleteBtn.textContent = 'Да, удалить';
      }
    });
  }
}