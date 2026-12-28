'use strict';
/* Keeps Burrowbook working without internet, and handles taps on its reminders. */
const CACHE = 'burrowbook-1', FILES = ['./', 'style.css', 'gl.js', 'models.js', 'world.js', 'audio.js', 'remind.js', 'editor.js', 'shell.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', ...['party', 'sleep', 'stare', 'wave', 'write'].map(p => `pics/${p}.jpg`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('burrowbook-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
/* The network first, so an update shows up at once, then the saved copy. */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const msg = { act: e.action || 'open', item: e.notification.data };
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async l => { const w = l.find(c => c.url.startsWith(self.registration.scope)); if (w) { w.postMessage(msg); if (msg.act === 'open') await w.focus(); } else await self.clients.openWindow('./'); }));
});
