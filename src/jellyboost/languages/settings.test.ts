import { describe, expect, it, vi } from 'vitest';

import {
    applyTrackLanguageOffer,
    baseLanguage,
    initialUnderstood,
    interfaceLanguageFor,
    libraryLanguageNames,
    metadataLanguageOptions,
    readUnderstood,
    setUserLanguages,
    trackLanguageOffer,
    trackLanguageOfferKey,
    understoodLanguagesHtml,
    uniqueCultures,
    type Culture
} from './settings';

const cultures: Culture[] = [
    { DisplayName: 'French', TwoLetterISOLanguageName: 'fr' },
    { DisplayName: 'English', TwoLetterISOLanguageName: 'en' },
    { DisplayName: 'German', TwoLetterISOLanguageName: 'de' },
    { DisplayName: 'French (Canada)', TwoLetterISOLanguageName: 'fr' }
];

describe('languages settings', () => {
    it('lists each language once, by name', () => {
        expect(uniqueCultures(cultures, 'en').map(c => c.TwoLetterISOLanguageName)).toEqual([ 'en', 'fr', 'de' ]);
    });

    it('names the languages in the interface language', () => {
        expect(uniqueCultures(cultures, 'fr').map(c => c.DisplayName)).toEqual([ 'Allemand', 'Anglais', 'Français' ]);
    });

    it('puts the library default first', () => {
        const html = metadataLanguageOptions(uniqueCultures(cultures, 'en'), 'Library default (French)');
        expect(html.startsWith('<option value="">Library default (French)</option>')).toBe(true);
        expect(html).toContain('<option value="de">German</option>');
    });

    it('shows the understood languages first, ticked, and reads them back in that order', () => {
        document.body.innerHTML = `<div>${understoodLanguagesHtml(uniqueCultures(cultures, 'en'), [ 'fr', 'en' ])}</div>`;
        const codes = Array.from(document.querySelectorAll('.chkUnderstoodLanguage')).map(e => e.getAttribute('data-lang'));
        expect(codes).toEqual([ 'fr', 'en', 'de' ]);
        expect(readUnderstood(document.body)).toEqual([ 'fr', 'en' ]);
    });

    it('ticks the interface language when no language is understood yet', () => {
        expect(initialUnderstood([], 'fr-FR', cultures)).toEqual([ 'fr' ]);
        expect(initialUnderstood([ 'en' ], 'fr', cultures)).toEqual([ 'en' ]);
        expect(initialUnderstood([], 'ja', cultures)).toEqual([]);
    });

    it('picks the interface translation of a language', () => {
        const available = [ '', 'en-GB', 'en-US', 'fr', 'fr-CA', 'pt-BR', 'pt-PT' ];
        expect(interfaceLanguageFor('fr', available)).toBe('fr');
        expect(interfaceLanguageFor('en', available)).toBe('en-US');
        expect(interfaceLanguageFor('pt', available)).toBe('pt-BR');
        expect(interfaceLanguageFor('de', available)).toBeNull();
        expect(baseLanguage('pt_BR')).toBe('pt');
    });

    it('names the library languages', () => {
        expect(libraryLanguageNames([ 'fr', 'pt-BR' ], cultures)).toBe('French, pt-BR');
    });

    it('sends an empty metadata language as null', async () => {
        const ajax = vi.fn().mockResolvedValue({});
        await setUserLanguages({ getUrl: p => `/base/${p}`, getJSON: vi.fn(), ajax }, 'u1', '', [ 'fr' ]);
        expect(ajax).toHaveBeenCalledWith(expect.objectContaining({
            type: 'POST',
            url: '/base/Jellyboost/Languages/Users/u1',
            data: JSON.stringify({ MetadataLanguage: null, UnderstoodLanguages: [ 'fr' ] })
        }));
    });
});

describe('audio and subtitle offer', () => {
    const withCodes: Culture[] = [
        { DisplayName: 'French', TwoLetterISOLanguageName: 'fr', ThreeLetterISOLanguageName: 'fre' },
        { DisplayName: 'Portuguese', TwoLetterISOLanguageName: 'pt', ThreeLetterISOLanguageName: 'por' },
        { DisplayName: 'Klingon', TwoLetterISOLanguageName: 'tl' }
    ];

    it('offers the new language for the empty preferences only', () => {
        expect(trackLanguageOffer('fr', null, {}, withCodes)).toEqual({ language: 'fr', code: 'fre', audio: true, subtitles: true });
        expect(trackLanguageOffer('fr', 'en', { AudioLanguagePreference: 'eng' }, withCodes)).toEqual({ language: 'fr', code: 'fre', audio: false, subtitles: true });
        expect(trackLanguageOffer('pt-BR', null, { SubtitleLanguagePreference: 'eng' }, withCodes)).toEqual({ language: 'pt', code: 'por', audio: true, subtitles: false });
    });

    it('offers nothing when the language did not change, is the library default, has no code, or both are set', () => {
        expect(trackLanguageOffer('fr', 'fr', {}, withCodes)).toBeNull();
        expect(trackLanguageOffer(null, 'fr', {}, withCodes)).toBeNull();
        expect(trackLanguageOffer('tl', null, {}, withCodes)).toBeNull();
        expect(trackLanguageOffer('fr', null, { AudioLanguagePreference: 'eng', SubtitleLanguagePreference: 'eng' }, withCodes)).toBeNull();
    });

    it('asks the matching question', () => {
        expect(trackLanguageOfferKey({ language: 'fr', code: 'fre', audio: true, subtitles: true })).toBe('JellyboostTrackLanguagesOfferBoth');
        expect(trackLanguageOfferKey({ language: 'fr', code: 'fre', audio: true, subtitles: false })).toBe('JellyboostTrackLanguagesOfferAudio');
        expect(trackLanguageOfferKey({ language: 'fr', code: 'fre', audio: false, subtitles: true })).toBe('JellyboostTrackLanguagesOfferSubtitles');
    });

    it('fills only what was empty', () => {
        const config = { AudioLanguagePreference: 'eng', SubtitleLanguagePreference: '' };
        applyTrackLanguageOffer(config, { language: 'fr', code: 'fre', audio: true, subtitles: true });
        expect(config).toEqual({ AudioLanguagePreference: 'eng', SubtitleLanguagePreference: 'fre' });
    });
});
