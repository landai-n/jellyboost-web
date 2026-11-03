import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    createLiveFeed,
    LIVE_INTERVAL_MS,
    LIVE_START_MESSAGE,
    LIVE_STOP_MESSAGE,
    shouldPoll,
    type LiveFeedDeps
} from './livePolling';
import type { DiscoverItem, LiveInfo } from './types';

const live = (...keys: string[]): LiveInfo => ({ downloads: [], requests: [], statuses: { available: keys } });
const flush = async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe('shouldPoll', () => {
    it('polls when no message ever arrived', () => {
        expect(shouldPoll(1000, null)).toBe(true);
    });

    it('does not poll while the push is alive', () => {
        expect(shouldPoll(10_000, 1000)).toBe(false);
        expect(shouldPoll(1000 + LIVE_INTERVAL_MS - 1, 1000)).toBe(false);
    });

    it('polls once a whole interval passed without a message', () => {
        expect(shouldPoll(1000 + LIVE_INTERVAL_MS, 1000)).toBe(true);
    });
});

describe('createLiveFeed', () => {
    let clock = 0;
    let push: ((data: unknown) => void) | null = null;
    let deps: LiveFeedDeps;
    const sent: string[] = [];
    const fetchLive = vi.fn<() => Promise<LiveInfo>>();

    beforeEach(() => {
        vi.useFakeTimers();
        clock = 0;
        push = null;
        sent.length = 0;
        fetchLive.mockReset();
        fetchLive.mockResolvedValue(live('movie:1'));
        deps = {
            fetchLive,
            sendMessage: name => sent.push(name),
            onPush: handler => {
                push = handler;
                return () => {
                    push = null;
                };
            },
            now: () => clock,
            isHidden: () => false
        };
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const advance = async (ms: number) => {
        clock += ms;
        await vi.advanceTimersByTimeAsync(ms);
        await flush();
    };

    it('starts with the first subscriber: asks for the push and loads once', async () => {
        const feed = createLiveFeed(deps);
        const off = feed.subscribe(() => undefined);
        await flush();

        expect(sent).toEqual([ LIVE_START_MESSAGE ]);
        expect(fetchLive).toHaveBeenCalledTimes(1);
        expect(feed.getSnapshot()?.statuses.get('movie:1')).toBe('available');

        off();
        expect(sent).toEqual([ LIVE_START_MESSAGE, LIVE_STOP_MESSAGE ]);
        expect(push).toBeNull();
    });

    it('shares one feed between subscribers and stops with the last', async () => {
        const feed = createLiveFeed(deps);
        const a = feed.subscribe(() => undefined);
        const b = feed.subscribe(() => undefined);
        await flush();
        expect(sent).toEqual([ LIVE_START_MESSAGE ]);

        a();
        expect(sent).toEqual([ LIVE_START_MESSAGE ]);
        b();
        expect(sent).toEqual([ LIVE_START_MESSAGE, LIVE_STOP_MESSAGE ]);
    });

    it('takes pushed snapshots (either casing) and notifies', async () => {
        const feed = createLiveFeed(deps);
        const listener = vi.fn();
        feed.subscribe(listener);
        await flush();
        const version = feed.getVersion();

        push!({ Downloads: [], Requests: [], Statuses: { requested: [ 'tv:5' ] } });
        expect(feed.getSnapshot()?.statuses.get('tv:5')).toBe('requested');
        expect(feed.getVersion()).toBeGreaterThan(version);
        expect(listener).toHaveBeenCalled();
    });

    it('does not poll while messages keep coming', async () => {
        const feed = createLiveFeed(deps);
        feed.subscribe(() => undefined);
        await flush();
        expect(fetchLive).toHaveBeenCalledTimes(1);

        // a message every 20 s: each tick of the 30 s timer sees a message from the last interval
        await advance(20_000);
        push!(live('movie:2'));
        await advance(10_000);
        expect(fetchLive).toHaveBeenCalledTimes(1);
        await advance(20_000);
        push!(live('movie:3'));
        await advance(10_000);
        expect(fetchLive).toHaveBeenCalledTimes(1);
    });

    it('falls back to polling every 30 s when nothing is pushed, asking for the push again', async () => {
        const feed = createLiveFeed(deps);
        feed.subscribe(() => undefined);
        await flush();
        expect(fetchLive).toHaveBeenCalledTimes(1);

        await advance(LIVE_INTERVAL_MS);
        expect(fetchLive).toHaveBeenCalledTimes(2);
        // re-subscribing stops first, so the server never holds two subscriptions for this socket
        expect(sent).toEqual([ LIVE_START_MESSAGE, LIVE_STOP_MESSAGE, LIVE_START_MESSAGE ]);

        await advance(LIVE_INTERVAL_MS);
        expect(fetchLive).toHaveBeenCalledTimes(3);
    });

    it('polls again once the push has been silent for an interval', async () => {
        const feed = createLiveFeed(deps);
        feed.subscribe(() => undefined);
        await flush();
        push!(live('movie:2')); // at t = 0
        await advance(LIVE_INTERVAL_MS); // exactly one interval of silence
        expect(fetchLive).toHaveBeenCalledTimes(2);
    });

    it('does not poll while the page is hidden', async () => {
        let hidden = true;
        const feed = createLiveFeed({ ...deps, isHidden: () => hidden });
        feed.subscribe(() => undefined);
        await flush();
        await advance(LIVE_INTERVAL_MS * 2);
        expect(fetchLive).toHaveBeenCalledTimes(1);

        hidden = false;
        await advance(LIVE_INTERVAL_MS);
        expect(fetchLive).toHaveBeenCalledTimes(2);
    });

    it('survives a failing poll', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        fetchLive.mockRejectedValueOnce(new Error('down'));
        const feed = createLiveFeed(deps);
        feed.subscribe(() => undefined);
        await flush();
        expect(feed.getSnapshot()).toBeNull();

        await advance(LIVE_INTERVAL_MS);
        expect(feed.getSnapshot()?.statuses.get('movie:1')).toBe('available');
        warn.mockRestore();
    });

    it('keeps a status the user just caused over an older snapshot', async () => {
        const feed = createLiveFeed(deps);
        feed.subscribe(() => undefined);
        await flush();

        feed.noteStatus('movie:9', 'requested');
        expect(feed.getLocal().get('movie:9')?.status).toBe('requested');

        push!({ downloads: [] as DiscoverItem[], requests: [], statuses: { requested: [ 'movie:9' ] } });
        expect(feed.getLocal().has('movie:9')).toBe(false);
    });
});
