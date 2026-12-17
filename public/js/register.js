// public/js/register.js
console.log('🚀 register.js загружен');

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

document.querySelectorAll('.btn-eye[data-input]').forEach((btn) => {
  btn.addEventListener('click', () => {
    togglePassword(btn.dataset.input, btn);
  });
});
// Показывать/скрывать поля ремонтника
document.getElementById('roleRepairman').addEventListener('change', (e) => {
  const show = e.target.checked;
  document.getElementById('repairmanTypeBlock').classList.toggle('hidden', !show);
  document.getElementById('specializationsBlock').classList.toggle('hidden', !show);
  document.getElementById('resumeBlock').classList.toggle('hidden', !show);
  document.getElementById('phone').required = show;
});

// Форма показывается сразу — без геолокации
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('registerForm');
  const geoStatus = document.getElementById('geoStatus');
  if (form) form.classList.remove('hidden');
  if (geoStatus) geoStatus.style.display = 'none';
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const statusEl = document.getElementById('statusMessage');
  const btn = document.getElementById('submitBtn');

  const roles = [];
  if (document.getElementById('roleProfessional').checked) roles.push('professional');
  if (document.getElementById('roleRepairman').checked) roles.push('repairman');
  if (document.getElementById('roleHobby').checked) roles.push('hobby');
  if (document.getElementById('roleSeller').checked) roles.push('seller');

  if (roles.length === 0) {
    statusEl.innerHTML = '<div class="error">⚠️ Выберите хотя бы одну роль</div>';
    return;
  }

  const repairmanType = document.querySelector('input[name="repairmanType"]:checked')?.value || null;
  const location = document.getElementById('location').value.trim();

  // Клиентская валидация — та же логика, что и в auth.js на сервере
  if (!isValidLocation(location)) {
    statusEl.innerHTML = '<div class="error">❌ Укажите населённый пункт из разрешённого списка (Волгодонск и район)</div>';
    document.getElementById('location').focus();
    return;
  }

  const password = document.getElementById('password').value;
  if (password.length < 8) {
    statusEl.innerHTML = '<div class="error">❌ Пароль должен быть не менее 8 символов</div>';
    return;
  }

  const specs = [];
  if (document.getElementById('specPhones').checked) specs.push('Смартфоны и планшеты');
  if (document.getElementById('specPC').checked) specs.push('Компьютерная техника');
  if (document.getElementById('specSoftware').checked) specs.push('Программный ремонт');
  if (document.getElementById('specHome').checked) specs.push('Бытовая аппаратура');
  if (document.getElementById('specAuto').checked) specs.push('Автоэлектроника');
  if (document.getElementById('specIndustrial').checked) specs.push('Промышленная электроника');

  const data = {
    login: document.getElementById('login').value.trim(),
    password,
    email: document.getElementById('email').value.trim() || null,
    full_name: document.getElementById('fullName').value.trim(),
    roles,
    repairman_type: repairmanType,
    specializations: specs,
    resume: document.getElementById('resume').value.trim() || null,
    phone: document.getElementById('phone').value.trim() || null,
    telegram: document.getElementById('telegram').value.trim() || null,
	invite_code: document.getElementById('inviteCode').value.trim(),
    location
  };

  btn.disabled = true;
  btn.textContent = '⏳ Регистрация...';

  try {
    const res = await fetch('/api/volgodonsk/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(data)
    });
    const result = await res.json();

    if (result.success) {
      if (result.token) localStorage.setItem('volg_token', result.token);
      if (result.user) localStorage.setItem('volg_user', JSON.stringify(result.user));

      statusEl.innerHTML = `<div class="success">🎉 ${result.message}<br><br>Перенаправление в личный кабинет...</div>`;
      btn.textContent = '✅ Готово';
      setTimeout(() => { window.location.href = '/volgodonsk/dashboard.html'; }, 1200);
    } else {
      statusEl.innerHTML = `<div class="error">❌ ${result.error}</div>`;
      btn.disabled = false;
      btn.textContent = '✅ Зарегистрироваться';
    }
  } catch (err) {
    statusEl.innerHTML = `<div class="error">❌ Ошибка сети: ${err.message}</div>`;
    btn.disabled = false;
    btn.textContent = '✅ Зарегистрироваться';
  }
});