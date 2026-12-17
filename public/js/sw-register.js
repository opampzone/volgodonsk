// public/js/sw-register.js
// Регистрация Service Worker. Подключается на всех страницах,
// где раньше был инлайновый <script> с navigator.serviceWorker.register.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('/volgodonsk/sw.js')
    .then((reg) => console.log('SW registered:', reg.scope))
    .catch((err) => console.error('SW error:', err));
}