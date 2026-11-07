import { describe, expect, it } from 'vitest';

import {
    bestThatExists,
    languageName,
    buildPatch,
    canCancelDownload,
    groupSettings,
    recentEvents,
    seasonTiers,
    summarizeEventData,
    upgradeCandidates,
    validateNumber
} from './helpers';
import type { GrabEpisode, GrabEvent, GrabSetting, GrabTitleSummary } from './types';

const title = (over: Partial<GrabTitleSummary>): GrabTitleSummary => ({
    id: 1, kind: 'movie', tmdbId: null, imdbId: null, name: 'A', year: 2000, originalLanguage: null, status: null, releaseDate: null,
    available: true, wanted: false, source: 'request', addedAt: '', requestedBy: null, hasFile: true, tier: 2, tierLabel: 'HD',
    episodes: { total: 0, aired: 0, onDisk: 0, wanted: 0 }, searching: false, downloading: false, upgradeRequested: 0, ...over
});

const setting = (over: Partial<GrabSetting>): GrabSetting => ({
    key: 'k', group: 'downloads', type: 'int', value: 3, default: 3, overridden: false, label: 'K', help: null, min: 1, max: 20, unit: null, ...over
});

describe('canCancelDownload', () => {
    it('allows the running states only', () => {
        expect(canCancelDownload('queued')).toBe(true);
        expect(canCancelDownload('importing')).toBe(true);
        expect(canCancelDownload('imported')).toBe(false);
        expect(canCancelDownload('failed')).toBe(false);
    });
});

describe('upgradeCandidates', () => {
    const titles = [
        title({ id: 1, name: 'Zeta', tier: 2 }),
        title({ id: 2, name: 'Alpha', tier: 2 }),
        title({ id: 3, name: 'Best', tier: 1 }),
        title({ id: 4, name: 'No file', hasFile: false, tier: 4 }),
        title({ id: 5, name: 'Worst show', kind: 'series', tier: 5 })
    ];

    it('keeps titles with a file below tier 1, worst tier first then by name', () => {
        expect(upgradeCandidates(titles, '', '').map(t => t.id)).toEqual([ 5, 2, 1 ]);
    });

    it('filters by kind and by name', () => {
        expect(upgradeCandidates(titles, 'series', '').map(t => t.id)).toEqual([ 5 ]);
        expect(upgradeCandidates(titles, '', ' ALP ').map(t => t.id)).toEqual([ 2 ]);
    });
});

describe('dubs', () => {
    it('a file below T1 is the best that exists when grab says so', () => {
        expect(bestThatExists({ tier: 3, effectiveTier: 1 })).toBe(true);
        expect(bestThatExists({ tier: 4, effectiveTier: 2 })).toBe(false);
        expect(bestThatExists({ tier: 3 })).toBe(false); // a grab before 1.5.5
        expect(bestThatExists({ tier: 1, effectiveTier: 1 })).toBe(false);
    });

    it('language names people read', () => {
        expect(languageName('french')).toBe('French');
        expect(languageName('french', 'fr')).toBe('Français');
        expect(languageName('klingon')).toBe('Klingon');
    });
});

describe('seasonTiers', () => {
    const ep = (season: number, tier: number | null): GrabEpisode => ({
        id: season * 100 + (tier ?? 0), season, episode: 1, name: null, airDate: null, wanted: false,
        file: tier === null ? null : { tier, tierLabel: `T${tier}`, sceneName: null, path: '', size: 1 }
    });

    it('takes the worst file of each season that has files', () => {
        expect(seasonTiers([ ep(2, 2), ep(1, 1), ep(1, 3), ep(3, null) ])).toEqual([
            { season: 1, tier: 3, tierLabel: 'T3', files: 2 },
            { season: 2, tier: 2, tierLabel: 'T2', files: 1 }
        ]);
    });
});

describe('events', () => {
    const events = [ 1, 3, 2 ].map(id => ({ id, at: '', kind: 'x', titleId: null, episodeId: null, downloadId: null, data: null }) as GrabEvent);

    it('lists the newest first and cuts', () => {
        expect(recentEvents(events, 2).map(e => e.id)).toEqual([ 3, 2 ]);
    });

    it('summarizes the data as key=value', () => {
        expect(summarizeEventData({ season: 2, name: 'x', gone: null, list: [ 1, 2 ] })).toBe('season=2 name=x list=[1,2]');
        expect(summarizeEventData(null)).toBe('');
        expect(summarizeEventData({ long: 'x'.repeat(300) })).toHaveLength(160);
    });
});

describe('groupSettings', () => {
    it('orders the groups and drops the empty ones', () => {
        const list = [ setting({ key: 'a', group: 'library' }), setting({ key: 'b', group: 'downloads' }), setting({ key: 'c', group: 'other' as never }) ];
        expect(groupSettings(list).map(g => g.group)).toEqual([ 'downloads', 'library', 'other' ]);
    });
});

describe('validateNumber', () => {
    it('checks the type and the limits', () => {
        const s = setting({});
        expect(validateNumber(s, '')).toBe('number');
        expect(validateNumber(s, 'abc')).toBe('number');
        expect(validateNumber(s, '2.5')).toBe('integer');
        expect(validateNumber(s, '0')).toBe('range');
        expect(validateNumber(s, '21')).toBe('range');
        expect(validateNumber(s, '5')).toBeUndefined();
        expect(validateNumber(setting({ type: 'float', min: null, max: null }), '0.25')).toBeUndefined();
    });
});

describe('buildPatch', () => {
    const settings = [
        setting({ key: 'maxDownloads' }),
        setting({ key: 'autoUpgrade', type: 'bool', value: false, default: false, min: null, max: null }),
        setting({ key: 'privateIndexers', type: 'text', value: 'PrivateTracker', default: '', overridden: true, min: null, max: null }),
        setting({ key: 'seedHours', type: 'float', value: 72, default: 72, min: null, max: null })
    ];

    it('sends only what changed', () => {
        const { patch, errors } = buildPatch(settings, { maxDownloads: '3', autoUpgrade: true, privateIndexers: 'PrivateTracker, X', seedHours: '72.0' });
        expect(patch).toEqual({ autoUpgrade: true, privateIndexers: 'PrivateTracker, X' });
        expect(errors).toEqual({});
    });

    it('sends numbers as numbers and null for a reset', () => {
        const { patch } = buildPatch(settings, { maxDownloads: '5', privateIndexers: null, autoUpgrade: null });
        expect(patch).toEqual({ maxDownloads: 5, privateIndexers: null });
    });

    it('sends a typed key, never an untouched one, and null to clear it', () => {
        const key = setting({ key: 'privateTrackerApiKey', type: 'secret', value: '', default: '', overridden: true, isSet: true, min: null, max: null });
        expect(buildPatch([ key ], { privateTrackerApiKey: 'ptk_new' }).patch).toEqual({ privateTrackerApiKey: 'ptk_new' });
        expect(buildPatch([ key ], { privateTrackerApiKey: '' }).patch).toEqual({});
        expect(buildPatch([ key ], {}).patch).toEqual({});
        expect(buildPatch([ key ], { privateTrackerApiKey: null }).patch).toEqual({ privateTrackerApiKey: null });
    });

    it('reports a bad number and leaves it out', () => {
        const { patch, errors } = buildPatch(settings, { maxDownloads: '99', autoUpgrade: true });
        expect(patch).toEqual({ autoUpgrade: true });
        expect(errors).toEqual({ maxDownloads: 'range' });
    });
});
