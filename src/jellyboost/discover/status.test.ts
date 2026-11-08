import { describe, expect, it } from 'vitest';

import {
    EMPTY_SNAPSHOT,
    formatPercent,
    itemKey,
    normalizeLive,
    pruneLocalStatuses,
    resolveBadge,
    seasonSpan,
    statusOf,
    toSnapshot,
    withLive,
    type LocalStatus
} from './status';
import type { DiscoverItem, DownloadInfo, LiveInfo } from './types';

const download = (patch: Partial<DownloadInfo> = {}): DownloadInfo => ({
    title: 'x', status: 'downloading', progress: 0.42, size: 100, sizeLeft: 58, eta: null, seasons: [], episodes: 0, entries: [], ...patch
});

const item = (patch: Partial<DiscoverItem> = {}): DiscoverItem => ({
    tmdbId: 1, mediaType: 'movie', title: 'T', year: 2024, posterPath: null, backdropPath: null, overview: null,
    voteAverage: null, rank: null, status: 'missing', jellyfinId: null, download: null, ...patch
});

describe('resolveBadge', () => {
    it('has no badge for missing titles', () => {
        expect(resolveBadge('missing', null)).toBeNull();
    });

    it.each([ 'available', 'partial', 'requested' ] as const)('maps %s to its own badge', status => {
        expect(resolveBadge(status, null)).toEqual({ kind: status });
    });

    it('hides "available" when asked (library recommendations)', () => {
        expect(resolveBadge('available', null, true)).toBeNull();
        expect(resolveBadge('requested', null, true)).toEqual({ kind: 'requested' });
    });

    it('lets a download win over the status, with its progress', () => {
        expect(resolveBadge('requested', download())).toEqual({ kind: 'downloading', progress: 0.42 });
        expect(resolveBadge('partial', download({ progress: 0.9 }))).toEqual({ kind: 'downloading', progress: 0.9 });
    });

    it.each([ 'warning', 'failed' ])('flags a %s download as stalled', status => {
        expect(resolveBadge('requested', download({ status }))).toEqual({ kind: 'stalled', progress: 0.42 });
    });

    it('keeps the progress in 0..1', () => {
        expect(resolveBadge('requested', download({ progress: 3 }))?.progress).toBe(1);
        expect(resolveBadge('requested', download({ progress: -1 }))?.progress).toBe(0);
        expect(resolveBadge('requested', download({ progress: Number.NaN }))?.progress).toBe(0);
    });
});

describe('formatPercent', () => {
    it('floors', () => {
        expect(formatPercent(0.999, 'en-US')).toBe('99%');
        expect(formatPercent(1, 'en-US')).toBe('100%');
        expect(formatPercent(0.425, 'fr').replace(/\s/g, ' ')).toBe('42 %');
    });
});

describe('live snapshot', () => {
    const live: LiveInfo = {
        downloads: [ item({ tmdbId: 7, status: 'requested', download: download() }) ],
        requests: [ item({ tmdbId: 8, status: 'requested', request: { state: 'notFound', requestedAt: null, requestedBy: null, seasons: [ 2 ] } }) ],
        statuses: { available: [ 'movie:1' ], partial: [ 'tv:2' ], requested: [ 'movie:7', 'movie:8' ] }
    };

    it('indexes statuses, downloads and requests by "type:id"', () => {
        const s = toSnapshot(live);
        expect(s.statuses.get('movie:1')).toBe('available');
        expect(s.statuses.get('tv:2')).toBe('partial');
        expect(s.downloads.get('movie:7')?.progress).toBe(0.42);
        expect(s.requests.get('movie:8')?.state).toBe('notFound');
        expect(itemKey(item({ mediaType: 'tv', tmdbId: 2 }))).toBe('tv:2');
    });

    it('lays the live state over a cached item', () => {
        const s = toSnapshot(live);
        expect(withLive(item({ tmdbId: 1 }), s).status).toBe('available');
        expect(withLive(item({ tmdbId: 7 }), s).download?.status).toBe('downloading');
        // titles absent from the snapshot are missing, whatever the cached page said
        expect(withLive(item({ tmdbId: 99, status: 'available' }), s).status).toBe('missing');
    });

    it('keeps the cached status before the first snapshot', () => {
        expect(withLive(item({ status: 'partial' }), null).status).toBe('partial');
        expect(statusOf('movie:1', null, new Map(), 'partial')).toBe('partial');
        expect(statusOf('movie:1', EMPTY_SNAPSHOT, new Map(), 'partial')).toBe('missing');
    });

    it('prefers a status the user just caused, until the server reports the title', () => {
        const local = new Map<string, LocalStatus>([ [ 'movie:5', { status: 'requested', at: 1000 } ] ]);
        const s = toSnapshot({ downloads: [], requests: [], statuses: {} });
        expect(statusOf('movie:5', s, local)).toBe('requested');

        pruneLocalStatuses(local, s, 2000);
        expect(local.has('movie:5')).toBe(true);

        pruneLocalStatuses(local, toSnapshot({ downloads: [], requests: [], statuses: { requested: [ 'movie:5' ] } }), 2000);
        expect(local.has('movie:5')).toBe(false);
    });

    it('drops local statuses after a minute', () => {
        const local = new Map<string, LocalStatus>([ [ 'movie:5', { status: 'requested', at: 0 } ] ]);
        pruneLocalStatuses(local, EMPTY_SNAPSHOT, 61_000);
        expect(local.size).toBe(0);
    });
});

describe('normalizeLive', () => {
    it('accepts camelCase (REST) and PascalCase (socket) payloads', () => {
        const camel = normalizeLive({ downloads: [ item() ], requests: [], statuses: { available: [ 'movie:1' ] } });
        const pascal = normalizeLive({ Downloads: [ item() ], Requests: [], Statuses: { available: [ 'movie:1' ] } });
        expect(pascal).toEqual(camel);
    });

    it('survives garbage', () => {
        expect(normalizeLive(null)).toEqual({ downloads: [], requests: [], statuses: {} });
        expect(normalizeLive('x')).toEqual({ downloads: [], requests: [], statuses: {} });
    });
});

describe('seasonSpan', () => {
    it('says one or two seasons as they are', () => {
        expect(seasonSpan([])).toBeNull();
        expect(seasonSpan([ 3 ])).toEqual({ kind: 'one', season: 3 });
        expect(seasonSpan([ 3, 2 ])).toEqual({ kind: 'pair', first: 2, second: 3 });
    });

    it('folds a run of seasons into a range', () => {
        expect(seasonSpan([ 5, 3, 4, 12, 6, 7, 8, 9, 10, 11 ])).toEqual({ kind: 'range', from: 3, to: 12 });
    });

    it('lists seasons with gaps, once each', () => {
        expect(seasonSpan([ 5, 1, 3, 3 ])).toEqual({ kind: 'list', head: [ 1, 3 ], last: 5 });
    });
});
