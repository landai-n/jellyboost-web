import { describe, expect, it } from 'vitest';

import { type Ladder, ladderOf, lastTier, missingFor, tierContents, wantsOf } from './ladder';
import type { ReleasesItem, ReleasesTier } from './types';

const tier = (over: Partial<ReleasesTier> = {}): ReleasesTier => ({ kind: 'movie', tier: 2, effectiveTier: 2, dubStatus: 'yes', fromSnapshot: false, ...over });
const item = (over: Partial<ReleasesItem> = {}): ReleasesItem => ({
    itemId: 'i1',
    fileCount: 1,
    archivedCount: 0,
    source: 'live',
    ladder: 'standard',
    betterTiers: [ 1 ],
    summary: { known: 1, unknown: 0, worstTier: 2, canImprove: true, activeWalks: 0, byTier: { 2: 1 } },
    items: [ tier() ],
    ...over
});

const ladder = (over: Partial<Ladder> = {}): Ladder => ({ dubs: [ 'fr' ], subs: [ 'en', 'fr' ], original: null, dubNone: false, ...over });

describe('ladder', () => {
    it('reads the lists the server sends, and grab\'s defaults when it sends none', () => {
        expect(ladderOf(item({ dubLanguages: [ 'fr' ], subLanguages: [ 'en', 'fr', 'id' ] }))).toEqual({ dubs: [ 'fr' ], subs: [ 'en', 'fr', 'id' ], original: null, dubNone: false });
        expect(ladderOf(item())).toEqual(ladder());
        expect(ladderOf(item({ ladder: 'french' })).original).toBe('fr');
        expect(ladderOf(item({ ladder: 'es', ladderLanguage: 'es', dubLanguages: [ 'fr', 'es' ], subLanguages: [ 'en' ] })).original).toBe('es');
        expect(ladderOf(item({ items: [ tier({ dubStatus: 'none' }) ] })).dubNone).toBe(true);
        expect(ladderOf(item({ items: [ tier({ dubStatus: 'none' }), tier() ] })).dubNone).toBe(false);
        expect(ladderOf(item({ ladder: 'french', items: [ tier({ dubStatus: 'none' }) ] })).dubNone).toBe(false);
    });

    it('wants dub audio first, then the other subtitles', () => {
        expect(wantsOf(ladder({ subs: [ 'en', 'fr', 'id' ] }))).toEqual([ { kind: 'audio', language: 'fr' }, { kind: 'subtitles', language: 'fr' }, { kind: 'subtitles', language: 'id' } ]);
        expect(wantsOf(ladder({ original: 'fr' }))).toEqual([ { kind: 'subtitles', language: 'en' }, { kind: 'subtitles', language: 'fr' } ]);
        expect(lastTier(ladder())).toBe(5);
        expect(lastTier(ladder({ subs: [ 'en', 'fr', 'id' ] }))).toBe(9);
    });

    it('describes the default tiers as before', () => {
        const standard = ladder();
        expect(tierContents(standard, 1)).toEqual({ original: true, audio: [ 'fr' ], subtitles: [ 'en', 'fr' ] });
        expect(tierContents(standard, 2)).toEqual({ original: true, audio: [ 'fr' ], subtitles: [ 'en' ] });
        expect(tierContents(standard, 3)).toEqual({ original: true, audio: [], subtitles: [ 'en', 'fr' ] });
        expect(tierContents(standard, 4)).toEqual({ original: true, audio: [], subtitles: [ 'en' ] });
        expect(tierContents(standard, 5)).toEqual({ original: false, audio: [ 'en' ], subtitles: [], without: 'en' });
        expect(tierContents(standard, 6)).toBeNull();

        const french = ladder({ original: 'fr' });
        expect(tierContents(french, 1)).toEqual({ original: true, audio: [ 'fr' ], subtitles: [ 'en', 'fr' ] });
        expect(tierContents(french, 3)).toEqual({ original: true, audio: [ 'fr' ], subtitles: [ 'fr' ] });
        expect(tierContents(french, 4)).toEqual({ original: true, audio: [ 'fr' ], subtitles: [] });
        expect(tierContents(french, 5)).toBeNull();
    });

    it('describes the tiers of the dashboard\'s lists: Indonesian subtitles too', () => {
        const withId = ladder({ subs: [ 'en', 'fr', 'id' ] });
        expect(tierContents(withId, 1)).toEqual({ original: true, audio: [ 'fr' ], subtitles: [ 'en', 'fr', 'id' ] });
        expect(tierContents(withId, 2)).toEqual({ original: true, audio: [ 'fr' ], subtitles: [ 'en', 'fr' ] });
        expect(tierContents(withId, 8)).toEqual({ original: true, audio: [], subtitles: [ 'en' ] });
        expect(tierContents(withId, 9)).toEqual({ original: false, audio: [ 'en' ], subtitles: [], without: 'en' });
        expect(tierContents(withId, 10)).toBeNull();
    });

    it('without a dub, leaves the dub audio out and reads a renumbered last tier', () => {
        const noDub = ladder({ dubNone: true });
        expect(tierContents(noDub, 1)).toEqual({ original: true, audio: [], subtitles: [ 'en', 'fr' ] });
        expect(tierContents(noDub, 2)).toEqual({ original: true, audio: [], subtitles: [ 'en' ] });
        // Jellyboost's own measure counts the last tier as 3 when no French dub exists
        expect(tierContents(noDub, 3)?.without).toBe('en');
        expect(tierContents(noDub, 5)?.without).toBe('en');
    });

    it('says what a copy lacks for a tier, from its real tracks', () => {
        // Mockingjay: French and English audio, French and English subtitles; tier 1 also wants Indonesian subtitles
        const mockingjay = { audio: [ 'fr', 'en' ], subtitles: [ 'fr', 'en' ] };
        expect(missingFor(ladder({ subs: [ 'en', 'fr', 'id' ] }), 1, mockingjay)).toEqual([ { kind: 'subtitles', language: 'id' } ]);
        expect(missingFor(ladder(), 1, mockingjay)).toEqual([]);

        // Tom & Jerry: English audio, French subtitles
        const tomAndJerry = { audio: [ 'en' ], subtitles: [ 'fr' ] };
        expect(missingFor(ladder(), 1, tomAndJerry)).toEqual([ { kind: 'audio', language: 'fr' }, { kind: 'subtitles', language: 'en' } ]);
        expect(missingFor(ladder(), 3, tomAndJerry)).toEqual([ { kind: 'subtitles', language: 'en' } ]);
        expect(missingFor(ladder({ original: 'fr' }), 1, { audio: [ 'fr' ], subtitles: [] })).toEqual([ { kind: 'subtitles', language: 'en' }, { kind: 'subtitles', language: 'fr' } ]);
        expect(missingFor(ladder(), 5, tomAndJerry)).toBeNull();
        expect(missingFor(ladder(), 6, tomAndJerry)).toBeNull();
    });
});
