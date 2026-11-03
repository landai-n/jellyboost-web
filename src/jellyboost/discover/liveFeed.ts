import { ServerConnections } from 'lib/jellyfin-apiclient';
import serverNotifications from 'scripts/serverNotifications';
import Events, { type Event } from 'utils/events';

import { discoverApi } from './client';
import { createLiveFeed, LIVE_PUSH_MESSAGE } from './livePolling';

/**
 * The one live feed of the app: downloads, requests and statuses, pushed over the Jellyfin
 * WebSocket (`JellyboostDiscoverLive`) with a 30 s poll as a fallback. It only runs while
 * something on screen subscribes to it.
 */
export const liveFeed = createLiveFeed({
    fetchLive: () => discoverApi.live(),
    sendMessage: (name, data) => {
        const apiClient = ServerConnections.currentApiClient();
        if (apiClient?.isMessageChannelOpen()) apiClient.sendMessage(name, data);
    },
    onPush: handler => {
        // serverNotifications re-triggers every message type it does not handle itself
        const listener = (_e: Event, _apiClient: unknown, data: unknown) => handler(data);
        Events.on(serverNotifications, LIVE_PUSH_MESSAGE, listener);
        return () => Events.off(serverNotifications, LIVE_PUSH_MESSAGE, listener);
    }
});
