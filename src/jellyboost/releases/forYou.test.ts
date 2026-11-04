import { describe, expect, it } from 'vitest';

import { forYou, languageCode, personLanguages } from './forYou';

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
});
