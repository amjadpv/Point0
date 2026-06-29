self.addEventListener('install', (event) => {
    // fast install
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    // delete all caches
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    console.log('SW: Deleting cache', cacheName);
                    return caches.delete(cacheName);
                })
            );
        }).then(() => {
            console.log('SW: Unregistering self');
            return self.registration.unregister();
        })
    );
    // take control immediately (to reload if needed, but unregister comes first usually)
    self.clients.claim();
});
