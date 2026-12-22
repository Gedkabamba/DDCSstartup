/* ============================================
   DDCS — Service Worker
   - Cache offline custom
   - Notifications push (blog)
   ============================================ */

const CACHE_VERSION = 'jd-v2.0.0';
const CACHE_STATIC = `${CACHE_VERSION}-static`;
const CACHE_PAGES = `${CACHE_VERSION}-pages`;

const STATIC_ASSETS = [
    './style.css',
    './script.js',
    './manifest.json',
    './offline.html',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable.png'
];

const PAGES = [
    './index.html',
    './services.html',
    './apropos.html',
    './blog.html',
    './contact.html',
    './mentions-legales.html'
];

// ===== INSTALL =====
self.addEventListener('install', (event) => {
    event.waitUntil(
        Promise.all([
            caches.open(CACHE_STATIC).then(cache => cache.addAll(STATIC_ASSETS)),
            caches.open(CACHE_PAGES).then(cache => cache.addAll(PAGES))
        ]).then(() => self.skipWaiting())
    );
});

// ===== ACTIVATE =====
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys.filter(key => !key.startsWith(CACHE_VERSION))
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

// ===== FETCH =====
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== self.location.origin) return;

    // Navigation HTML : network-first → fallback cache → fallback offline.html
    if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
        event.respondWith(
            fetch(request)
                .then(response => {
                    const copy = response.clone();
                    caches.open(CACHE_PAGES).then(cache => cache.put(request, copy));
                    return response;
                })
                .catch(() =>
                    caches.match(request).then(cached => {
                        if (cached) return cached;
                        // Page jamais visitée ET hors-ligne → page offline custom
                        return caches.match('./offline.html');
                    })
                )
        );
        return;
    }

    // Assets : cache-first
    event.respondWith(
        caches.match(request).then(cached => {
            if (cached) return cached;
            return fetch(request).then(response => {
                const copy = response.clone();
                caches.open(CACHE_STATIC).then(cache => cache.put(request, copy));
                return response;
            });
        })
    );
});

// ===== PUSH NOTIFICATIONS =====
self.addEventListener('push', (event) => {
    let data = {
        title: 'DDCS',
        body: 'Un nouvel article vient de paraître.',
        url: './blog.html',
        tag: 'jd-blog'
    };

    if (event.data) {
        try {
            const parsed = event.data.json();
            data = { ...data, ...parsed };
        } catch {
            data.body = event.data.text();
        }
    }

    event.waitUntil(
        self.registration.showNotification(data.title, {
            body: data.body,
            icon: './icons/icon-192.png',
            badge: './icons/icon-192.png',
            tag: data.tag,
            data: { url: data.url },
            vibrate: [100, 50, 100],
            requireInteraction: false
        })
    );
});

// ===== CLIC SUR NOTIFICATION =====
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const targetUrl = event.notification.data?.url || './blog.html';

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true })
            .then(windowClients => {
                // Si un onglet du site est déjà ouvert, on le focus
                for (const client of windowClients) {
                    if (client.url.includes(self.location.origin) && 'focus' in client) {
                        client.navigate(targetUrl);
                        return client.focus();
                    }
                }
                // Sinon, on en ouvre un nouveau
                if (clients.openWindow) return clients.openWindow(targetUrl);
            })
    );
});