// Beim Veröffentlichen setzt seite.yml hier eine Prüfsumme ein. Daran erkennt die App eine neue Version.
const LAGER = 'kasama-0';
const HUELLE = ['./', 'css/stil.css', 'js/app.js', 'js/ui.js', 'js/wischen.js', 'js/update.js', 'js/packen.js', 'js/einkauf.js', 'js/kalender.js', 'js/einstellungen.js', 'js/logik.js', 'js/daten.js', 'js/gruppen.js', 'js/speicher.js', 'js/abgleich.js', 'js/fotos.js', 'js/config.js',
  'fonts/figtree.woff2', 'fonts/bricolage.woff2', 'icons/icon.svg', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(LAGER).then(c => c.addAll(HUELLE.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => /^(kasama|dreierlei)-/.test(n) && n !== LAGER).map(n => caches.delete(n)))).then(() => self.clients.claim())));
// Erst Netz, dann Lager: Neuerungen sind sofort da, im Supermarkt ohne Empfang läuft die App trotzdem.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const lager = await caches.open(LAGER);
    try {
      const r = await fetch(e.request, { cache: 'no-cache', signal: AbortSignal.timeout(5000) });
      if (r.ok) lager.put(e.request, r.clone());
      return r;
    } catch { return await lager.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? lager.match('./') : Response.error()); }
  })());
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.titel || 'Kasama', { body: d.text || '', tag: d.tag || undefined, renotify: Boolean(d.tag), icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
      requireInteraction: Boolean(d.dringend), vibrate: d.dringend ? [200, 100, 200, 100, 400] : [120], data: { tab: d.tab } }),
    self.clients.matchAll({ type: 'window' }).then(l => l.forEach(c => c.postMessage('neu'))),
  ]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const ziel = './#' + (/^[a-z]+$/.test(e.notification.data?.tab || '') ? e.notification.data.tab : 'heute');
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async l => { if (l[0]) { await l[0].focus(); return l[0].navigate(ziel).catch(() => {}); } return self.clients.openWindow(ziel); }));
});
