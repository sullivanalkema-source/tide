// Serve from cache, refresh in the background: instant open, works offline,
// and edits show up on the next launch. Bump CACHE if you add or rename files.
const CACHE = 'tide-v1';
const SHELL = ['./', 'index.html', 'styles.css', 'manifest.webmanifest',
  'app.js', 'ui.js', 'custom.js', 'settings.js', 'storage.js', 'day.js',
  'icon-192.png', 'apple-touch-icon.png'];
const FONTS = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@125,500..800&family=Instrument+Sans:wght@400..600&display=swap';

async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL);
  // Fonts are cached up front too, but a failure there must not block install.
  try {
    const css = await fetch(FONTS);
    const urls = [...(await css.clone().text()).matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]);
    await cache.put(FONTS, css);
    await cache.addAll(urls);
  } catch {}
}

self.addEventListener('install', (e) => e.waitUntil(precache().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tide-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const ours = url.origin === location.origin || url.hostname.endsWith('.gstatic.com') || url.hostname === 'fonts.googleapis.com';
  if (e.request.method !== 'GET' || !ours) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const cached = await cache.match(e.request, { ignoreVary: true });
    const fresh = fetch(e.request, { cache: 'no-cache' }).then((res) => {
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    });
    if (cached) { e.waitUntil(fresh.catch(() => {})); return cached; }
    return fresh;
  }));
});
