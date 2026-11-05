import { describe, expect, it } from 'vitest';

import { ACTIVE_POLL_MS, describedTier, downloadProgress, hasTiers, isPreparing, isSupportedType, noFrenchDub, pollInterval, shownWalk, singleTier, tierDescriptionKey, tierName, walkLine } from './format';
import type { ReleasesItem, ReleasesTier, ReleasesWalk } from './types';

const walk = (over: Partial<ReleasesWalk> = {}): ReleasesWalk => ({ id: 1, status: 'queued', active: true, ...over });
const tier = (over: Partial<ReleasesTier> = {}): ReleasesTier => ({ kind: 'movie', tier: 4, effectiveTier: 4, dubStatus: 'yes', fromSnapshot: false, ...over });
const item = (over: Partial<ReleasesItem> = {}): ReleasesItem => ({
    itemId: 'i1',
    fileCount: 1,
    archivedCount: 0,
    source: 'live',
    ladder: 'standard',
    betterTiers: [ 1, 2, 3 ],
    summary: { known: 1, unknown: 0, worstTier: 4, canImprove: true, activeWalks: 0, byTier: { 4: 1 } },
    items: [ tier() ],
    ...over
});

describe('visibility', () => {
    it('only movies, episodes, seasons and series', () => {
        expect([ 'Movie', 'Episode', 'Season', 'Series' ].every(isSupportedType)).toBe(true);
        expect([ 'Audio', 'BoxSet', null, undefined ].some(isSupportedType)).toBe(false);
    });

    it('shows nothing when nothing is known', () => {
        expect(hasTiers(undefined)).toBe(false);
        expect(hasTiers(item({ source: 'none', items: [] }))).toBe(false);
        expect(hasTiers(item({ fileCount: 0 }))).toBe(false);
        expect(hasTiers(item())).toBe(true);
        expect(hasTiers(item({ source: 'snapshot' }))).toBe(true);
    });

    it('shows a title whose tiers were worked out from its tracks like any other', () => {
        expect(hasTiers(item({ source: 'measured', items: [ tier({ measured: true }) ] }))).toBe(true);
    });

    it('keeps showing a search that is getting its files ready, whatever else is known', () => {
        const preparing = { phase: 'restoring', files: 3, filesReady: 1 };
        expect(hasTiers(item({ preparing, source: 'none', items: [] }))).toBe(true);
        expect(hasTiers(item({ preparing, fileCount: 0 }))).toBe(false);
        expect(isPreparing(item({ preparing }))).toBe(true);
        expect(isPreparing(item({ preparing: null }))).toBe(false);
        expect(isPreparing(item())).toBe(false);
        expect(isPreparing(undefined)).toBe(false);
    });
});

describe('polling', () => {
    it('polls only while a search runs', () => {
        expect(pollInterval(undefined)).toBe(0);
        expect(pollInterval(item())).toBe(0);
        expect(pollInterval(item({ summary: { ...item().summary, activeWalks: 2 } }))).toBe(ACTIVE_POLL_MS);
    });

    it('polls while the files get ready, then until the search runs', () => {
        expect(pollInterval(item({ preparing: { phase: 'waiting-for-grab', files: 1, filesReady: 1 } }))).toBe(ACTIVE_POLL_MS);
        expect(pollInterval(item({ preparing: null }))).toBe(0);
    });
});

describe('tier text', () => {
    it('names tiers and the floor', () => {
        expect(tierName(1)).toBe('T1');
        expect(tierName(6)).toBe('JellyboostReleasesBelowFloor');
    });

    it('describes the requirements of the right ladder', () => {
        expect(tierDescriptionKey('standard', 4, false)).toBe('JellyboostReleasesStandardTier4');
        expect(tierDescriptionKey('french', 2, false)).toBe('JellyboostReleasesFrenchTier2');
    });

    it('without a French dub effective tiers 1 to 3 stand for 3 to 5', () => {
        expect(describedTier('standard', 1, true)).toBe(3);
        expect(describedTier('standard', 3, true)).toBe(5);
        expect(describedTier('standard', 4, true)).toBe(4);
        expect(describedTier('french', 1, true)).toBe(1);
        expect(noFrenchDub(item({ items: [ tier({ dubStatus: 'none' }) ] }))).toBe(true);
        expect(noFrenchDub(item({ items: [ tier({ dubStatus: 'none' }), tier({ dubStatus: 'yes' }) ] }))).toBe(false);
        expect(noFrenchDub(item({ ladder: 'french', items: [ tier({ dubStatus: 'none' }) ] }))).toBe(false);
    });

    it('shows a single title\'s tier, not a folder\'s', () => {
        expect(singleTier(item())?.effectiveTier).toBe(4);
        expect(singleTier(item({ items: [ tier(), tier() ] }))).toBeNull();
        expect(singleTier(item({ items: [ tier({ effectiveTier: null }) ] }))).toBeNull();
    });
});

describe('walks', () => {
    it('describes each status', () => {
        expect(walkLine(walk({ status: 'downloading', progress: 41.6 }))).toEqual({ key: 'JellyboostReleasesWalkDownloading', args: [ 42 ] });
        expect(walkLine(walk({ status: 'searching' })).key).toBe('JellyboostReleasesWalkSearching');
        expect(walkLine(walk({ status: 'done', active: false, startTier: 4, currentTier: 2 })).key).toBe('JellyboostReleasesWalkUpgraded');
        expect(walkLine(walk({ status: 'exhausted', active: false, startTier: 4, currentTier: 4 })).key).toBe('JellyboostReleasesWalkNothing');
        expect(walkLine(walk({ status: 'cancelled', active: false })).key).toBe('JellyboostReleasesWalkCancelled');
        expect(walkLine(walk({ status: 'failed', active: false })).key).toBe('JellyboostReleasesWalkFailed');
    });

    it('shows the active walk that has made the least progress', () => {
        const a = walk({ id: 1, status: 'downloading', progress: 80 });
        const b = walk({ id: 2, status: 'downloading', progress: 10 });
        const c = walk({ id: 3, status: 'done', active: false });
        expect(shownWalk(item({ items: [ tier({ walk: a }), tier({ walk: b }), tier({ walk: c }) ] }))?.id).toBe(2);
        expect(shownWalk(item({ items: [ tier({ walk: c }) ] }))?.id).toBe(3);
        expect(shownWalk(item())).toBeNull();
    });

    it('averages the progress of downloading walks', () => {
        const down = (p: number) => tier({ walk: walk({ status: 'downloading', progress: p }) });
        expect(downloadProgress(item({ items: [ down(20), down(60) ] }))).toBe(40);
        expect(downloadProgress(item({ items: [ tier({ walk: walk({ status: 'searching' }) }) ] }))).toBeNull();
    });
});
