// public/admin-v2/js/admin-common.js
// Общие утилиты админки v2.

export const CONFIG = {
  API_URL: '/api/volgodonsk',
  LOGIN_URL: '/volgodonsk/login.html',
  CHAT_URL: '/volgodonsk/chat.html',
};

// --- Экранирование HTML ---
// Безопасно и для текста, и для значений атрибутов.
export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// --- HTTP ---

export class ApiError extends Error {
  constructor(code, message, status) {
    super(message);
    this.code = code;      // 'unauthorized' | 'forbidden' | 'network' | 'not_admin'
    this.status = status;  // HTTP status или 0 для сетевых/локальных
  }
}

function clearAuth() {
  try {
    localStorage.removeItem('volg_user');
    localStorage.removeItem('volg_token');
  } catch {}
}

// Низкоуровневый fetch. Бросает ApiError:
//   - network (нет связи)
//   - unauthorized (401, + редирект на логин)
//   - forbidden (403, без редиректа)
export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let resp;
  try {
    resp = await fetch(`${CONFIG.API_URL}${path}`, {
      ...options,
      headers,
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError('network', 'Нет связи с сервером', 0);
  }

  if (resp.status === 401) {
    clearAuth();
    window.location.href = CONFIG.LOGIN_URL;
    throw new ApiError('unauthorized', 'Сессия истекла', 401);
  }

  if (resp.status === 403) {
    let detail = 'Доступ запрещён';
    try {
      const data = await resp.clone().json();
      if (data?.error) detail = data.error;
    } catch {}
    throw new ApiError('forbidden', detail, 403);
  }

  return resp;
}

// Высокоуровневая обёртка: НЕ бросает. Возвращает
//   { ok: true,  status, data }               — успех (2xx, JSON распарсен)
//   { ok: false, status, error: string }      — ошибка (любая)
// Позволяет писать код без try/catch вокруг каждого запроса.
export async function apiJson(path, options = {}) {
  try {
    const resp = await apiFetch(path, options);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        error: data?.error || `HTTP ${resp.status}`,
      };
    }
    return { ok: true, status: resp.status, data };
  } catch (e) {
    if (e instanceof ApiError) {
      return { ok: false, status: e.status, error: e.message, code: e.code };
    }
    return { ok: false, status: 0, error: e.message || 'Ошибка' };
  }
}

// --- Аутентификация ---

// Проверка is_admin по localStorage + редирект.
// Реальная защита — на сервере (403), это только UX.
export function requireAdmin() {
  try {
    const u = JSON.parse(localStorage.getItem('volg_user') || 'null');
    if (u && u.is_admin) return u;
  } catch {}
  toast('Требуется вход администратора', 'error');
  setTimeout(() => { window.location.href = CONFIG.CHAT_URL; }, 1200);
  throw new ApiError('not_admin', 'Not admin', 0);
}

export async function logoutAdmin() {
  try { await apiFetch('/logout', { method: 'POST' }); } catch {}
  clearAuth();
  window.location.href = CONFIG.LOGIN_URL;
}

// --- UI: toast ---

function getToastContainer() {
  let el = document.getElementById('__toast_container');
  if (!el) {
    el = document.createElement('div');
    el.id = '__toast_container';
    el.className = 'toast-container';
    document.body.appendChild(el);
  }
  return el;
}

// type: 'success' | 'error' | 'warning' | 'info'
export function toast(message, type = 'info', duration = 3000) {
  const container = getToastContainer();
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = String(message);
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  container.appendChild(el);
  requestAnimationFrame(() => el.classList.add('toast-visible'));
  setTimeout(() => {
    el.classList.remove('toast-visible');
    setTimeout(() => el.remove(), 200);
  }, duration);
}

// --- UI: confirm ---

// Promise-based диалог. Возвращает true при подтверждении.
export function confirmDialog(message, {
  title = 'Подтверждение',
  confirmText = 'ОК',
  cancelText = 'Отмена',
  danger = false,
} = {}) {
  return new Promise(resolve => {
    const overlay = document.createElement('div');
    overlay.className = 'dialog-overlay';
    overlay.innerHTML = `
      <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="__dlg_title">
        <h3 id="__dlg_title" class="dialog-title">${escapeHtml(title)}</h3>
        <p class="dialog-message">${escapeHtml(message)}</p>
        <div class="dialog-actions">
          <button type="button" class="btn dialog-cancel">${escapeHtml(cancelText)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'} dialog-confirm">${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('dialog-visible'));

    const close = (result) => {
      overlay.classList.remove('dialog-visible');
      setTimeout(() => overlay.remove(), 200);
      resolve(result);
    };

    overlay.querySelector('.dialog-confirm').addEventListener('click', () => close(true));
    overlay.querySelector('.dialog-cancel').addEventListener('click', () => close(false));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(false); });
    document.addEventListener('keydown', function onKey(e) {
      if (e.key === 'Escape') { document.removeEventListener('keydown', onKey); close(false); }
    });
    overlay.querySelector('.dialog-confirm').focus();
  });
}

// --- Утилиты ---

export function showError(el, msg) {
  if (el) el.innerHTML = `<div class="error">${escapeHtml(msg)}</div>`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('ru-RU');
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? '—' : d.toLocaleString('ru-RU');
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;