import type { TierLadder } from './types';

/** The parts of a Jellyfin media stream the panel reads. */
export interface StreamLike {
    Type?: string | null
    Language?: string | null
}

/** Audio and subtitle languages of a file, as ISO 639-1 codes when known ("en", "fr"), else as given. */
export interface Tracks {
    audio: string[]
    subtitles: string[]
}

const ALIASES: Record<string, string> = {
    en: 'en', eng: 'en', english: 'en',
    fr: 'fr', fre: 'fr', fra: 'fr', french: 'fr', 'fr-fr': 'fr', 'fr-ca': 'fr', 'fr-be': 'fr', vff: 'fr', vfq: 'fr',
    de: 'de', ger: 'de', deu: 'de', german: 'de',
    es: 'es', spa: 'es', spanish: 'es',
    it: 'it', ita: 'it', italian: 'it',
    ja: 'ja', jpn: 'ja', japanese: 'ja',
    ko: 'ko', kor: 'ko', korean: 'ko',
    // "in" is the withdrawn ISO 639-1 code some older files still carry
    id: 'id', in: 'id', ind: 'id', indonesian: 'id', 'bahasa indonesia': 'id'
};

/** ISO 639-2 codes (bibliographic and terminology) of the languages files commonly carry → ISO 639-1. */
const ISO_639_2: Record<string, string> = {
    eng: 'en', fre: 'fr', fra: 'fr', ger: 'de', deu: 'de', spa: 'es', ita: 'it', jpn: 'ja', kor: 'ko',
    por: 'pt', dut: 'nl', nld: 'nl', chi: 'zh', zho: 'zh', rus: 'ru', rum: 'ro', ron: 'ro', tha: 'th',
    hin: 'hi', swe: 'sv', dan: 'da', nor: 'no', nob: 'nb', fin: 'fi', pol: 'pl', tur: 'tr', ara: 'ar',
    heb: 'he', gre: 'el', ell: 'el', cze: 'cs', ces: 'cs', hun: 'hu', ukr: 'uk', vie: 'vi', ind: 'id',
    per: 'fa', fas: 'fa', ice: 'is', isl: 'is', may: 'ms', msa: 'ms'
};

/** "eng", "English", "fre" → "en", "en", "fr"; null for unknown ("und", empty). */
export function normalizeLanguage(language: string | null | undefined): string | null {
    const key = (language ?? '').trim().toLowerCase();
    if (!key || key === 'und' || key === 'unknown' || key === 'mul' || key === 'zxx') return null;
    return ALIASES[key] ?? key;
}

/** One code per language, whatever the source says: "fre", "fr-CA", "French" → "fr"; null for none or undefined. */
export function languageCode(language: string | null | undefined): string | null {
    const code = normalizeLanguage(language);
    if (!code) return null;
    const base = code.split(/[-_]/)[0];
    return ALIASES[base] ?? ISO_639_2[base] ?? base;
}

const unique = (values: (string | null)[]) => values.filter((v, i): v is string => !!v && values.indexOf(v) === i);

/** The languages of the file's audio and subtitle tracks, in track order, one code per language ("ind" and "id" are one). */
export function tracksOf(streams: readonly StreamLike[] | null | undefined): Tracks | null {
    if (!streams?.length) return null;
    return {
        audio: unique(streams.filter(s => s.Type === 'Audio').map(s => languageCode(s.Language))),
        subtitles: unique(streams.filter(s => s.Type === 'Subtitle').map(s => languageCode(s.Language)))
    };
}

/** What a tier asks for that the panel can check on the file itself (the original audio is taken as present). */
interface Needs {
    frenchAudio: boolean
    englishSubtitles: boolean
    frenchSubtitles: boolean
}

function needsOf(ladder: TierLadder, tier: number): Needs | null {
    if (ladder === 'french') {
        switch (tier) {
            case 1: return { frenchAudio: true, englishSubtitles: true, frenchSubtitles: true };
            case 2: return { frenchAudio: true, englishSubtitles: true, frenchSubtitles: false };
            case 3: return { frenchAudio: true, englishSubtitles: false, frenchSubtitles: true };
            case 4: return { frenchAudio: true, englishSubtitles: false, frenchSubtitles: false };
            default: return null;
        }
    }
    switch (tier) {
        case 1: return { frenchAudio: true, englishSubtitles: true, frenchSubtitles: true };
        case 2: return { frenchAudio: true, englishSubtitles: true, frenchSubtitles: false };
        case 3: return { frenchAudio: false, englishSubtitles: true, frenchSubtitles: true };
        case 4: return { frenchAudio: false, englishSubtitles: true, frenchSubtitles: false };
        default: return null;
    }
}

export type MissingTrack = 'frenchAudio' | 'englishSubtitles' | 'frenchSubtitles';

/**
 * What the file lacks to reach `tier`, from its real tracks: e.g. a copy with English audio and French subtitles
 * lacks only English subtitles for tier 3. Empty when nothing checkable is missing (the difference is then the
 * original audio, which the panel cannot tell); null when the tier has no requirements to compare.
 */
export function missingFor(ladder: TierLadder, tier: number, tracks: Tracks): MissingTrack[] | null {
    const needs = needsOf(ladder, tier);
    if (!needs) return null;
    const missing: MissingTrack[] = [];
    if (needs.frenchAudio && !tracks.audio.includes('fr')) missing.push('frenchAudio');
    if (needs.englishSubtitles && !tracks.subtitles.includes('en')) missing.push('englishSubtitles');
    if (needs.frenchSubtitles && !tracks.subtitles.includes('fr')) missing.push('frenchSubtitles');
    return missing;
}

/** "English", "anglais"... in the interface language; the code itself when the browser cannot name it. */
export function languageName(code: string, locale: string): string {
    try {
        const name = new Intl.DisplayNames([ locale ], { type: 'language' }).of(code);
        return name && name !== code ? name : code;
    } catch {
        return code;
    }
}

/** "English and French", "anglais, espagnol et français": `and` is the interface language's word. */
export function listOf(parts: string[], and: string): string {
    if (parts.length <= 1) return parts.join('');
    return `${parts.slice(0, -1).join(', ')} ${and} ${parts[parts.length - 1]}`;
}
