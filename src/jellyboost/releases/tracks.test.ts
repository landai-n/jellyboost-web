import { describe, expect, it } from 'vitest';

import { languageName, listOf, missingFor, normalizeLanguage, tracksOf } from './tracks';

describe('tracks', () => {
    it('normalizes the usual language codes', () => {
        expect(normalizeLanguage('eng')).toBe('en');
        expect(normalizeLanguage('fre')).toBe('fr');
        expect(normalizeLanguage('French')).toBe('fr');
        expect(normalizeLanguage('und')).toBeNull();
        expect(normalizeLanguage(undefined)).toBeNull();
        expect(normalizeLanguage('por')).toBe('por');
    });

    it('reads audio and subtitle languages without repeats', () => {
        const tracks = tracksOf([
            { Type: 'Video' },
            { Type: 'Audio', Language: 'eng' },
            { Type: 'Audio', Language: 'eng' },
            { Type: 'Subtitle', Language: 'fre' },
            { Type: 'Subtitle', Language: 'und' }
        ]);
        expect(tracks).toEqual({ audio: [ 'en' ], subtitles: [ 'fr' ] });
        expect(tracksOf([])).toBeNull();
    });

    it('says what a copy lacks for a tier, from its real tracks', () => {
        // Tom & Jerry: English audio, French subtitles, tier 5 (no English subtitles)
        const tomAndJerry = { audio: [ 'en' ], subtitles: [ 'fr' ] };
        expect(missingFor('standard', 1, tomAndJerry)).toEqual([ 'frenchAudio', 'englishSubtitles' ]);
        expect(missingFor('standard', 3, tomAndJerry)).toEqual([ 'englishSubtitles' ]);
        expect(missingFor('french', 1, { audio: [ 'fr' ], subtitles: [] })).toEqual([ 'englishSubtitles', 'frenchSubtitles' ]);
        expect(missingFor('standard', 4, { audio: [ 'en' ], subtitles: [ 'en' ] })).toEqual([]);
        expect(missingFor('standard', 6, tomAndJerry)).toBeNull();
    });

    it('names languages and lists in the interface language', () => {
        expect(languageName('en', 'en-US')).toBe('English');
        expect(languageName('fr', 'fr')).toBe('français');
        expect(listOf([ 'English', 'French' ], 'and')).toBe('English and French');
        expect(listOf([ 'anglais', 'espagnol', 'français' ], 'et')).toBe('anglais, espagnol et français');
        expect(listOf([ 'English' ], 'and')).toBe('English');
    });
});
