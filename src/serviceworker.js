/* eslint-env serviceworker */

function getApiClient(serverId) {
    return Promise.resolve(window.connectionManager.getApiClient(serverId));
}

function executeAction(action, data, serverId) {
    return getApiClient(serverId).then(function (apiClient) {
        switch (action) {
            case 'cancel-install':
                return apiClient.cancelPackageInstallation(data.id);
            case 'restart':
                return apiClient.restartServer();
            default:
                clients.openWindow('/');
                return Promise.resolve();
        }
    });
}

/* eslint-disable-next-line no-restricted-globals -- self is valid in a serviceworker environment */
self.addEventListener('notificationclick', function (event) {
    const notification = event.notification;
    notification.close();

    const data = notification.data;
    const serverId = data.serverId;
    const action = event.action;

    if (!action) {
        clients.openWindow('/');
        event.waitUntil(Promise.resolve());
        return;
    }

    event.waitUntil(executeAction(action, data, serverId));
}, false);

// JELLYBOOST: replace a caching worker left by jellyfin-web 10.9 or older. That worker (Workbox) kept the
// whole app on the device and served it instead of the server's; this one would otherwise wait until
// every tab of the site is closed, which phones never do, so they kept running the old app. Take over at
// once, drop its caches and, only when there were some, reload the open pages onto the current app.
/* eslint-disable-next-line no-restricted-globals -- self is valid in a serviceworker environment */
self.addEventListener('install', () => self.skipWaiting());

/* eslint-disable-next-line no-restricted-globals -- self is valid in a serviceworker environment */
self.addEventListener('activate', event => event.waitUntil((async () => {
    // every browser with service workers has the Cache API
    const stale = await caches.keys(); // eslint-disable-line compat/compat
    await Promise.all(stale.map(key => caches.delete(key))); // eslint-disable-line compat/compat
    /* eslint-disable-next-line no-restricted-globals -- self is valid in a serviceworker environment */
    await self.clients.claim();
    if (!stale.length) return;

    /* eslint-disable-next-line no-restricted-globals -- self is valid in a serviceworker environment */
    const pages = await self.clients.matchAll({ type: 'window' });
    await Promise.all(pages.map(page => page.navigate(page.url).catch(() => undefined)));
})()));
