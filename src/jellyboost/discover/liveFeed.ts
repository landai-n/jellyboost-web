import type { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';
import { SUBSCRIPTION_REGISTRY } from '@jellyfin/sdk/lib/websocket/constants';

import { ServerConnections } from 'lib/jellyfin-apiclient';

import { discoverApi } from './client';
import { createLiveFeed, LIVE_PUSH_MESSAGE, LIVE_START_MESSAGE, LIVE_STOP_MESSAGE } from './livePolling';

type LiveMessageType = OutboundWebSocketMessageType;

/**
 * The SDK's socket sends a subscription's Start and Stop messages itself, and Start again after a reconnect, for the
 * message types it knows. Discover's push is one more: Start goes without data, so the server uses its own interval.
 */
(SUBSCRIPTION_REGISTRY as Record<string, unknown>)[LIVE_PUSH_MESSAGE] = {
    messageType: LIVE_PUSH_MESSAGE,
    createStartMessage: () => ({ MessageType: LIVE_START_MESSAGE }),
    createStopMessage: () => ({ MessageType: LIVE_STOP_MESSAGE })
};

interface SubscribingApiClient {
    subscribe?: (types: LiveMessageType[], onMessage: (message: { Data?: unknown }) => void) => () => void
}

/**
 * The one live feed of the app: downloads, requests and statuses, pushed over the Jellyfin
 * WebSocket (`JellyboostDiscoverLive`) with a 30 s poll as a fallback. It only runs while
 * something on screen subscribes to it. The socket is the SDK's (web 12): the legacy client's
 * is no longer opened.
 */
export const liveFeed = createLiveFeed({
    fetchLive: () => discoverApi.live(),
    onPush: handler => {
        const apiClient = ServerConnections.currentApiClient() as SubscribingApiClient | undefined;
        const unsubscribe = apiClient?.subscribe?.([ LIVE_PUSH_MESSAGE as LiveMessageType ], ({ Data }) => handler(Data));
        return unsubscribe ?? (() => { /* no socket: the poll carries the feed */ });
    }
});
