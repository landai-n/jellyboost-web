import { describe, expect, it } from 'vitest';

import { betterFor, forYou, languageCode, mergeGains, personLanguages, tierGainsFor } from './forYou';
import type { Ladder } from './ladder';

describe('forYou', () => {
    it('reduces every spelling of a language to one code', () => {
        expect(languageCode('fre')).toBe('fr');
        expect(languageCode('fr-CA')).toBe('fr');
        expect(languageCode('French')).toBe('fr');
        expect(languageCode('por')).toBe('pt');
        expect(languageCode('pt-BR')).toBe('pt');
        expect(languageCode('ger')).toBe('de');
        expect(languageCode('und')).toBeNull();
        expect(languageCode('')).toBeNull();
    });

    it('takes the understood languages first, then the audio, subtitle and metadata languages', () => {
        const all = { understood: [ 'de', 'en' ], audioPreference: 'fre', subtitlePreference: 'spa', metadataLanguage: 'it' };
        expect(personLanguages(all)).toEqual([ 'de', 'en' ]);
        expect(personLanguages({ ...all, understood: [] })).toEqual([ 'fr' ]);
        expect(personLanguages({ ...all, understood: null, audioPreference: '' })).toEqual([ 'es' ]);
        expect(personLanguages({ understood: [], audioPreference: null, subtitlePreference: null, metadataLanguage: 'it-IT' })).toEqual([ 'it' ]);
        expect(personLanguages({})).toEqual([]);
        expect(personLanguages({ understood: [ 'fr', 'fre', 'fr-FR' ] })).toEqual([ 'fr' ]);
    });

    it('prefers audio in a language the person reads', () => {
        const tracks = { audio: [ 'en', 'fr' ], subtitles: [ 'en' ] };
        expect(forYou(tracks, [ 'fr' ])).toEqual({ kind: 'audio', language: 'fr' });
        expect(forYou(tracks, [ 'de', 'en' ])).toEqual({ kind: 'audio', language: 'en' });
    });

    it('falls back to subtitles, then to nothing', () => {
        const t4 = { audio: [ 'en' ], subtitles: [ 'en' ] };
        const t3 = { audio: [ 'en' ], subtitles: [ 'en', 'fr' ] };
        expect(forYou(t3, [ 'fr' ])).toEqual({ kind: 'subtitles', language: 'fr' });
        expect(forYou(t4, [ 'fr' ])).toEqual({ kind: 'nothing' });
        expect(forYou({ audio: [ 'ja' ], subtitles: [ 'por' ] }, [ 'pt' ])).toEqual({ kind: 'subtitles', language: 'pt' });
    });

    it('says nothing when the person has no language set', () => {
        expect(forYou({ audio: [ 'en' ], subtitles: [] }, [])).toBeNull();
    });

    describe('betterFor', () => {
        const household = (subs: string[], original: string | null = null): Ladder => ({ dubs: [ 'fr' ], subs, original, dubNone: false });
        // Mockingjay: French and English audio, French and English subtitles
        const frEn = { audio: [ 'fr', 'en' ], subtitles: [ 'fr', 'en' ] };

        it('names what the better version adds in the person\'s languages', () => {
            // ladder: dub French; subtitles English, French, Indonesian. Tier 2 lacks Indonesian subtitles
            const withId = household([ 'en', 'fr', 'id' ]);
            expect(betterFor(withId, 1, frEn, [ 'fr', 'en', 'id' ])).toEqual({ gains: [ { kind: 'subtitles', language: 'id' } ], notSearched: [] });
            expect(betterFor(withId, 1, frEn, [ 'fr' ])).toEqual({ gains: [], notSearched: [] });
        });

        it('names the languages the person reads that the ladder does not look for', () => {
            expect(betterFor(household([ 'en', 'fr' ]), 1, frEn, [ 'fr', 'en', 'id' ])).toEqual({ gains: [ { kind: 'original' } ], notSearched: [ 'id' ] });
            const withId = { audio: [ 'fr', 'en' ], subtitles: [ 'fr', 'en', 'id' ] };
            expect(betterFor(household([ 'en', 'fr' ]), 1, withId, [ 'fr', 'en', 'id' ])).toEqual({ gains: [ { kind: 'original' } ], notSearched: [] });
        });

        it('keeps only what the person can use', () => {
            // Tom & Jerry: English audio, French subtitles; tier 1 adds French audio and English subtitles
            const tomAndJerry = { audio: [ 'en' ], subtitles: [ 'fr' ] };
            const ladder = household([ 'en', 'fr' ]);
            expect(betterFor(ladder, 1, tomAndJerry, [ 'fr' ])).toEqual({ gains: [ { kind: 'audio', language: 'fr' } ], notSearched: [] });
            expect(betterFor(ladder, 1, tomAndJerry, [ 'en', 'id' ])).toEqual({ gains: [ { kind: 'subtitles', language: 'en' } ], notSearched: [ 'id' ] });
            expect(betterFor(ladder, 1, tomAndJerry, [ 'id' ])).toEqual({ gains: [], notSearched: [ 'id' ] });
        });

        it('says nothing for itself when the person or the tier is unknown', () => {
            expect(betterFor(household([ 'en', 'fr' ]), 1, frEn, [])).toBeNull();
            expect(betterFor(household([ 'en', 'fr' ]), 6, frEn, [ 'fr' ])).toBeNull();
            expect(betterFor(household([ 'en', 'fr' ], 'fr'), 1, frEn, [ 'fr' ])).toEqual({ gains: [], notSearched: [] });
        });
    });

    describe('tierGainsFor', () => {
        // ladder: dub French; subtitles English, French, Indonesian. Wants: fr audio, fr subs, id subs: tiers 1..8, last 9
        const ladder: Ladder = { dubs: [ 'fr' ], subs: [ 'en', 'fr', 'id' ], original: null, dubNone: false };

        it('offers nothing to someone who reads English and French when only Indonesian subtitles are missing', () => {
            // tier 2: original + French audio, English and French subtitles, no Indonesian
            expect(tierGainsFor(ladder, 2, 1, [ 'fr', 'en' ])).toEqual([]);
            expect(tierGainsFor(ladder, 2, 1, [ 'fr', 'en', 'id' ])).toEqual([ { kind: 'subtitles', language: 'id' } ]);
        });

        it('keeps what the person reads, and the original audio', () => {
            // tier 4: no French subtitles, no Indonesian
            expect(tierGainsFor(ladder, 4, 1, [ 'fr' ])).toEqual([ { kind: 'subtitles', language: 'fr' } ]);
            // last tier: English audio without English subtitles
            expect(tierGainsFor(ladder, 9, 1, [ 'de' ])).toEqual([ { kind: 'original' } ]);
            // below the ladder: everything is new
            expect(tierGainsFor(ladder, 10, 2, [ 'fr' ])).toEqual([ { kind: 'original' }, { kind: 'audio', language: 'fr' }, { kind: 'subtitles', language: 'fr' } ]);
        });

        it('says nothing for itself when the person or a tier is unknown', () => {
            expect(tierGainsFor(ladder, 2, 1, [])).toBeNull();
            expect(tierGainsFor(ladder, 2, 42, [ 'fr' ])).toBeNull();
            expect(tierGainsFor(ladder, Number.NaN, 1, [ 'fr' ])).toBeNull();
        });

        it('merges the gains of several files once each', () => {
            const fr = { kind: 'audio' as const, language: 'fr' };
            expect(mergeGains([ [ fr ], [], [ fr, { kind: 'original' } ] ])).toEqual([ fr, { kind: 'original' } ]);
        });
    });
});
