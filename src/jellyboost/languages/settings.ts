import escapeHtml from 'escape-html';

import { languageName } from '../releases/tracks';

/** The languages of one person, as `Jellyboost/Languages/Users/{id}` sends them (PascalCase, the server's default). */
export interface UserLanguages {
    MetadataLanguage: string | null
    UnderstoodLanguages: string[]
    LibraryLanguages: string[]
}

/** A culture of `/Localization/Cultures`. */
export interface Culture {
    DisplayName: string
    TwoLetterISOLanguageName: string
    /** ISO 639-2 (`fre`, `eng`): what the audio and subtitle preferences hold. */
    ThreeLetterISOLanguageName?: string
}

/** The part of the legacy ApiClient this module needs. */
export interface LanguagesApiClient {
    getUrl(path: string): string
    getJSON(url: string): Promise<unknown>
    ajax(request: { type: string, url: string, data: string, contentType: string, dataType: string }): Promise<unknown>
}

const path = (userId: string) => `Jellyboost/Languages/Users/${userId}`;

export function getUserLanguages(apiClient: LanguagesApiClient, userId: string): Promise<UserLanguages> {
    return apiClient.getJSON(apiClient.getUrl(path(userId))) as Promise<UserLanguages>;
}

export function setUserLanguages(apiClient: LanguagesApiClient, userId: string, metadataLanguage: string | null, understood: string[]): Promise<UserLanguages> {
    return apiClient.ajax({
        type: 'POST',
        url: apiClient.getUrl(path(userId)),
        data: JSON.stringify({ MetadataLanguage: metadataLanguage || null, UnderstoodLanguages: understood }),
        contentType: 'application/json',
        dataType: 'json'
    }) as Promise<UserLanguages>;
}

/**
 * One entry per two-letter language (the server lists some twice), named in the interface language when the browser can
 * ("Français", "Anglais"; the server only has English names), sorted by that name.
 */
export function uniqueCultures(cultures: Culture[], locale: string): Culture[] {
    const seen = new Set<string>();
    return cultures
        .filter(c => c.TwoLetterISOLanguageName && !seen.has(c.TwoLetterISOLanguageName) && seen.add(c.TwoLetterISOLanguageName))
        .map(c => {
            const name = languageName(c.TwoLetterISOLanguageName, locale);
            const named = name === c.TwoLetterISOLanguageName ? c.DisplayName : name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
            return { ...c, DisplayName: named };
        })
        .sort((a, b) => a.DisplayName.localeCompare(b.DisplayName, locale));
}

/** The options of the metadata language select: "Library default (French)" first, then every language. */
export function metadataLanguageOptions(cultures: Culture[], libraryDefault: string): string {
    const first = `<option value="">${escapeHtml(libraryDefault)}</option>`;
    return first + cultures.map(c => `<option value="${escapeHtml(c.TwoLetterISOLanguageName)}">${escapeHtml(c.DisplayName)}</option>`).join('');
}

/** The checkboxes of the languages a person understands; the checked ones first, in the order they were given. */
export function understoodLanguagesHtml(cultures: Culture[], understood: string[]): string {
    const checked = understood.map(code => cultures.find(c => c.TwoLetterISOLanguageName === code)).filter((c): c is Culture => !!c);
    const rest = cultures.filter(c => !understood.includes(c.TwoLetterISOLanguageName));
    return [ ...checked, ...rest ].map(c => {
        const isChecked = understood.includes(c.TwoLetterISOLanguageName) ? ' checked' : '';
        return `<label><input type="checkbox" is="emby-checkbox" class="chkUnderstoodLanguage" data-lang="${escapeHtml(c.TwoLetterISOLanguageName)}"${isChecked} /><span>${escapeHtml(c.DisplayName)}</span></label>`;
    }).join('');
}

/** The languages ticked when the list opens: the ones saved, or else the person's language (when the server knows it). */
export function initialUnderstood(understood: string[], language: string, cultures: Culture[]): string[] {
    if (understood.length) return understood;
    const base = baseLanguage(language);
    return cultures.some(c => c.TwoLetterISOLanguageName === base) ? [ base ] : [];
}

/** The two-letter language of a tag (`fr-CA`, `pt_BR`, `en-US` → `fr`, `pt`, `en`). */
export function baseLanguage(tag: string | null | undefined): string {
    return (tag || '').split(/[-_]/)[0].toLowerCase();
}

/**
 * The interface translation for a language among the ones the client has (the values of its interface language list):
 * the same tag, then American English for English, then any variant; null when the client has none.
 */
export function interfaceLanguageFor(language: string, available: string[]): string | null {
    const base = baseLanguage(language);
    return available.find(v => v === language)
        ?? (base === 'en' ? available.find(v => v === 'en-US') : undefined)
        ?? available.find(v => v && baseLanguage(v) === base)
        ?? null;
}

/** The languages ticked in the list, in the order shown. */
export function readUnderstood(container: ParentNode): string[] {
    return Array.from(container.querySelectorAll<HTMLInputElement>('.chkUnderstoodLanguage'))
        .filter(c => c.checked)
        .map(c => c.getAttribute('data-lang') || '')
        .filter(Boolean);
}

/** The names of the library languages, for "Library default (French)"; codes the cultures do not know are shown as they are. */
export function libraryLanguageNames(codes: string[], cultures: Culture[]): string {
    return codes.map(code => cultures.find(c => c.TwoLetterISOLanguageName === code.split('-')[0])?.DisplayName ?? code).join(', ');
}

/** The audio and subtitle preferences of a user configuration (ISO 639-2 codes; empty = none). */
export interface TrackLanguagePreferences {
    AudioLanguagePreference?: string | null
    SubtitleLanguagePreference?: string | null
}

/** What to offer after a new metadata language is saved: that language for the track preferences that are empty. */
export interface TrackLanguageOffer {
    /** The two-letter language (`fr`), to name it. */
    language: string
    /** The ISO 639-2 code (`fre`) the preferences take. */
    code: string
    audio: boolean
    subtitles: boolean
}

/**
 * The offer to use the new metadata language for audio and subtitles too, or null: only when the metadata language changed to
 * a language (not the library default), the server knows its three-letter code, and at least one preference is empty. The
 * preferences that are set are never touched.
 */
export function trackLanguageOffer(
    metadataLanguage: string | null | undefined,
    previous: string | null | undefined,
    preferences: TrackLanguagePreferences,
    cultures: Culture[]
): TrackLanguageOffer | null {
    if (!metadataLanguage || metadataLanguage === (previous || null)) return null;
    const language = metadataLanguage.split('-')[0].toLowerCase();
    const code = cultures.find(c => c.TwoLetterISOLanguageName === language && c.ThreeLetterISOLanguageName)?.ThreeLetterISOLanguageName;
    if (!code) return null;
    const audio = !preferences.AudioLanguagePreference;
    const subtitles = !preferences.SubtitleLanguagePreference;
    return audio || subtitles ? { language, code, audio, subtitles } : null;
}

/** The string key of the question, depending on which preferences are empty. */
export function trackLanguageOfferKey(offer: TrackLanguageOffer): string {
    if (offer.audio && offer.subtitles) return 'JellyboostTrackLanguagesOfferBoth';
    return offer.audio ? 'JellyboostTrackLanguagesOfferAudio' : 'JellyboostTrackLanguagesOfferSubtitles';
}

/** Fills the empty preferences the offer covers; the others stay as they are. */
export function applyTrackLanguageOffer<T extends TrackLanguagePreferences>(preferences: T, offer: TrackLanguageOffer): T {
    if (offer.audio && !preferences.AudioLanguagePreference) preferences.AudioLanguagePreference = offer.code;
    if (offer.subtitles && !preferences.SubtitleLanguagePreference) preferences.SubtitleLanguagePreference = offer.code;
    return preferences;
}
