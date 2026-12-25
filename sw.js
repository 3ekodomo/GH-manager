const CACHE_NAME = 'gh-uploader-v7';
const SHARE_CACHE = 'gh-uploader-shared';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './icon.svg',
  './pwa-192x192.png',
  './pwa-512x512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key !== CACHE_NAME && key !== SHARE_CACHE)
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

function isShareTargetRequest(request, url) {
  if (request.method !== 'POST') return false;
  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  return (
    url.pathname === new URL('./', self.registration.scope).pathname ||
    url.pathname.endsWith('/share-target') ||
    contentType.includes('multipart/form-data') ||
    contentType.includes('application/x-www-form-urlencoded')
  );
}

async function saveSharedPayload(formData) {
  const files = [];

  for (const value of formData.getAll('shared_files')) {
    if (value instanceof File) files.push(value);
  }

  if (files.length === 0) {
    for (const [, value] of formData.entries()) {
      if (value instanceof File) files.push(value);
    }
  }

  if (files.length === 0) {
    const title = formData.get('title');
    const text = formData.get('text');
    const content = [title, text].filter((v) => typeof v === 'string' && v.trim()).join('\n\n');
    if (content) {
      files.push(new File([content], 'shared_content.txt', { type: 'text/plain' }));
    }
  }

  if (files.length === 0) return null;

  const cache = await caches.open(SHARE_CACHE);
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  const keys = [];

  for (let i = 0; i < files.length; i++) {
    const key = new URL(`./__gh_shared__/${id}/${i}`, self.registration.scope).href;
    await cache.put(
      key,
      new Response(files[i], {
        headers: {
          'Content-Type': files[i].type || 'application/octet-stream',
          'X-Shared-Filename': encodeURIComponent(files[i].name || '')
        }
      })
    );
    keys.push(key);
  }

  const metaKey = new URL(`./__gh_shared__/${id}/meta`, self.registration.scope).href;
  await cache.put(
    metaKey,
    new Response(
      JSON.stringify({
        keys,
        names: files.map((file) => file.name || ''),
        types: files.map((file) => file.type || '')
      }),
      { headers: { 'Content-Type': 'application/json' } }
    )
  );

  return id;
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (isShareTargetRequest(event.request, url)) {
    event.respondWith((async () => {
      try {
        const id = await saveSharedPayload(await event.request.formData());
        if (id) {
          const destination = new URL('./', self.registration.scope);
          destination.searchParams.set('shared', id);
          return Response.redirect(destination.href, 303);
        }
      } catch (error) {
        console.error('Share Target processing failed:', error);
      }
      return Response.redirect(new URL('./', self.registration.scope).href, 303);
    })());
    return;
  }

  // Only cache same-origin GET requests; never cache GitHub API calls.
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
  );
});
