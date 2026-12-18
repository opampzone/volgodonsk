// public/sw.js
// Стратегия:
//   - HTML-навигация: network-first + fallback на кэш → offline.html.
//   - Статика (js/css/шрифты/картинки/manifest): stale-while-revalidate —
//     отдаём из кэша мгновенно, обновляем в фоне.
//   - API (/api/*) и Socket.IO (/socket.io/*) не перехватываются.
//
// SW зарегистрирован с scope /volgodonsk/ (см. sw-register.js),
// поэтому запросы к /api/ и /socket.io/ в этот обработчик не попадают.
// Явная проверка isApiOrSocket — defense-in-depth на случай смены scope.
//
// При изменении логики кэширования поднимите CACHE_VERSION —
// старые кэши удалятся в activate.

const CACHE_VERSION = 'v3';
const CACHE_NAME = `volgodonsk-${CACHE_VERSION}`;
const OFFLINE_URL = '/volgodonsk/offline.html';
const STATIC_DESTINATIONS = new Set(['style', 'script', 'image', 'font', 'manifest']);

// Максимум записей в кэше. При превышении удаляются самые старые по
// порядку вставки (не строгий LRU, но достаточно для нашего объёма).
// При росте приложения и частых деплоях (новые версии файлов) — можно
// уменьшить или перейти на Workbox с полноценным TTL.
const MAX_CACHE_ENTRIES = 200;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAME);
        await cache.add(new Request(OFFLINE_URL, { cache: 'reload' }));
      } catch {
        // offline.html может отсутствовать — не критично
      }
      // skipWaiting: для этого приложения (без ленивых чанков) безопасно.
      // Старая вкладка продолжит работать со своим уже загруженным JS,
      // а свежая сразу получит новый SW.
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter(n => n !== CACHE_NAME).map(n => caches.delete(n))
      );
      await self.clients.claim();
    })()
  );
});

function isOurOrigin(url) {
  return url.origin === self.location.origin;
}

function isApiOrSocket(url) {
  return url.pathname.startsWith('/api/') || url.pathname.startsWith('/socket.io/');
}

function isVolgodonskPath(url) {
  return url.pathname === '/volgodonsk' || url.pathname.startsWith('/volgodonsk/');
}

// Кэшируем только полноценные same-origin 200-ответы.
// 206 Partial Content (Range-запросы) и opaque (cross-origin без CORS)
// в Cache API класть нельзя — cache.put() выбросит TypeError.
function isCacheableResponse(resp) {
  return resp && resp.status === 200 && resp.type === 'basic';
}

async function putInCache(cache, req, resp) {
  if (!isCacheableResponse(resp)) return;
  try {
    await cache.put(req, resp);
    await enforceCacheLimit(cache);
  } catch {
    // Quota exceeded или TypeError на неподходящем ответе — молча пропускаем
  }
}

async function enforceCacheLimit(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length <= MAX_CACHE_ENTRIES) return;
    const excess = keys.length - MAX_CACHE_ENTRIES;
    for (let i = 0; i < excess; i++) {
      await cache.delete(keys[i]);
    }
  } catch {}
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (!isOurOrigin(url)) return;

  // Явно не трогаем API и Socket.IO. При текущем scope /volgodonsk/
  // эти запросы в обработчик не попадают, но проверка документирует
  // намерение и страхует от изменения scope.
  if (isApiOrSocket(url)) return;

  // Работаем только с /volgodonsk/* (учитывая /volgodonsk без слэша).
  if (!isVolgodonskPath(url)) return;

  // HTML-навигация (MPA, включая iframe внутри admin-v2).
  // admin-v2/*.html и dashboard.html — статика без пользовательских данных
  // (SPA-паттерн: данные грузятся через API). Кэшировать безопасно.
  if (req.mode === 'navigate') {
    event.respondWith(handleNavigate(req));
    return;
  }

  // Статика + manifest.json — stale-while-revalidate.
  const isManifest = url.pathname.endsWith('/manifest.json');
  if (STATIC_DESTINATIONS.has(req.destination) || isManifest) {
    event.respondWith(handleStatic(req));
  }
});

async function handleNavigate(req) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const fresh = await fetch(req);
    if (isCacheableResponse(fresh)) {
      await putInCache(cache, req, fresh.clone());
    }
    return fresh;
  } catch {
    // Офлайн. Сначала точное совпадение URL (с query), потом без query.
    // ignoreSearch для navigate — компромисс: пользователь увидит
    // закэшированную страницу с параметрами, даже если запросил без них.
    // Лучше, чем offline.html (для страниц без параметров сработает
    // точное совпадение и без ignoreSearch).
    let cached = await cache.match(req);
    if (!cached) {
      cached = await cache.match(req, { ignoreSearch: true });
    }
    if (cached) return cached;

    const offline = await cache.match(OFFLINE_URL);
    if (offline) return offline;

    return new Response(
      '<!DOCTYPE html><meta charset="utf-8"><title>Офлайн</title><p>Нет соединения с сервером.</p>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}

async function handleStatic(req) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(req);

  // Фоновая ревалидация — не блокирует ответ пользователю.
  const networkPromise = fetch(req)
    .then((resp) => {
      if (isCacheableResponse(resp)) {
        return putInCache(cache, req, resp.clone()).then(() => resp);
      }
      return resp;
    })
    .catch(() => null);

  // Есть в кэше — отдаём мгновенно, обновление идёт в фоне.
  if (cached) {
    networkPromise.catch(() => {});
    return cached;
  }

  // Нет в кэше — ждём сеть.
  const fresh = await networkPromise;
  if (fresh) return fresh;

  return new Response('', { status: 503 });
}