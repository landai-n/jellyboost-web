import { normalizeLive, pruneLocalStatuses, toSnapshot, type LiveSnapshot, type LocalStatus } from './status';
import type { ItemStatus, LiveInfo } from './types';

/** Client to server: start / stop receiving `JellyboostDiscoverLive` messages. */
export const LIVE_START_MESSAGE = 'JellyboostDiscoverLiveStart';
export const LIVE_STOP_MESSAGE = 'JellyboostDiscoverLiveStop';
/** Server to client: same payload as `GET /Jellyboost/Discover/Live`. */
export const LIVE_PUSH_MESSAGE = 'JellyboostDiscoverLive';
export const LIVE_INTERVAL_MS = 30_000;

/**
 * The polling fallback: the socket push is the source, so a poll is only needed when no message
 * arrived within the last interval (or none ever did).
 */
export function shouldPoll(now: number, lastMessageAt: number | null, intervalMs = LIVE_INTERVAL_MS): boolean {
    return lastMessageAt === null || now - lastMessageAt >= intervalMs;
}

export interface LiveFeedDeps {
    fetchLive: () => Promise<LiveInfo>
    /** Sends a message over the Jellyfin WebSocket (a no-op when it is closed). */
    sendMessage: (name: string, data: unknown) => void
    /** Listens to `JellyboostDiscoverLive`; returns the unsubscribe function. */
    onPush: (handler: (data: unknown) => void) => () => void
    now?: () => number
    setInterval?: (fn: () => void, ms: number) => unknown
    clearInterval?: (handle: unknown) => void
    isHidden?: () => boolean
    intervalMs?: number
}

export interface LiveFeed {
    /** Starts the feed with the first subscriber and stops it with the last one. */
    subscribe: (listener: () => void) => () => void
    getSnapshot: () => LiveSnapshot | null
    /** Changes whenever the snapshot or a local status does (for `useSyncExternalStore`). */
    getVersion: () => number
    /** Polls now, e.g. after a new search. */
    refresh: () => Promise<void>
    /** Records a status the user just caused (a request), until the server catches up. */
    noteStatus: (key: string, status: ItemStatus) => void
    getLocal: () => Map<string, LocalStatus>
}

export function createLiveFeed(deps: LiveFeedDeps): LiveFeed {
    const now = deps.now ?? (() => Date.now());
    const setTimer = deps.setInterval ?? ((fn, ms) => setInterval(fn, ms));
    const clearTimer = deps.clearInterval ?? (handle => clearInterval(handle as ReturnType<typeof setInterval>));
    const isHidden = deps.isHidden ?? (() => typeof document !== 'undefined' && document.hidden); // eslint-disable-line compat/compat
    const intervalMs = deps.intervalMs ?? LIVE_INTERVAL_MS;

    const listeners = new Set<() => void>();
    const local = new Map<string, LocalStatus>();
    let snapshot: LiveSnapshot | null = null;
    let lastMessageAt: number | null = null;
    let timer: unknown = null;
    let offPush: (() => void) | null = null;
    let inflight: Promise<void> | null = null;
    let version = 0;

    const notify = () => {
        for (const fn of listeners) fn();
    };

    const publish = (info: LiveInfo) => {
        snapshot = toSnapshot(info);
        pruneLocalStatuses(local, snapshot, now());
        version++;
        notify();
    };

    const poll = (): Promise<void> => {
        // the next poll waits for this one, so a slow answer never piles requests up
        if (inflight) return inflight;
        inflight = deps.fetchLive()
            .then(info => publish(normalizeLive(info)))
            .catch(err => console.warn('[Jellyboost] discover live poll failed', err))
            .finally(() => {
                inflight = null;
            });
        return inflight;
    };

    const tick = () => {
        if (isHidden()) return;
        if (shouldPoll(now(), lastMessageAt, intervalMs)) {
            // no push: ask again to be pushed (the socket may have been re-opened) and poll.
            // Stop first so a subscription that is still alive on the server is not doubled.
            deps.sendMessage(LIVE_STOP_MESSAGE, null);
            deps.sendMessage(LIVE_START_MESSAGE, null);
            void poll();
        }
    };

    const start = () => {
        offPush = deps.onPush(data => {
            lastMessageAt = now();
            publish(normalizeLive(data));
        });
        deps.sendMessage(LIVE_START_MESSAGE, null);
        void poll();
        timer = setTimer(tick, intervalMs);
    };

    const stop = () => {
        offPush?.();
        offPush = null;
        if (timer !== null) clearTimer(timer);
        timer = null;
        lastMessageAt = null;
        deps.sendMessage(LIVE_STOP_MESSAGE, null);
    };

    return {
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1) start();
            return () => {
                if (!listeners.delete(listener)) return;
                if (listeners.size === 0) stop();
            };
        },
        getSnapshot: () => snapshot,
        getVersion: () => version,
        // a poll already under way may predate the change: wait for it, then ask again
        refresh: () => (inflight ? inflight.then(poll) : poll()),
        noteStatus(key, status) {
            local.set(key, { status, at: now() });
            version++;
            notify();
        },
        getLocal: () => local
    };
}
