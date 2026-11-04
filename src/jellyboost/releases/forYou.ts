import { normalizeLanguage, type Tracks } from './tracks';

// The "for you" line of the panel: the household tier says how well the copy serves everybody; this line says
// whether it works for the person looking, from the file's real tracks and the languages that person reads.

/** ISO 639-2 codes (bibliographic and terminology) of the languages files commonly carry → ISO 639-1. */
const ISO_639_2: Record<string, string> = {
    eng: 'en', fre: 'fr', fra: 'fr', ger: 'de', deu: 'de', spa: 'es', ita: 'it', jpn: 'ja', kor: 'ko',
    por: 'pt', dut: 'nl', nld: 'nl', chi: 'zh', zho: 'zh', rus: 'ru', rum: 'ro', ron: 'ro', tha: 'th',
    hin: 'hi', swe: 'sv', dan: 'da', nor: 'no', nob: 'nb', fin: 'fi', pol: 'pl', tur: 'tr', ara: 'ar',
    heb: 'he', gre: 'el', ell: 'el', cze: 'cs', ces: 'cs', hun: 'hu', ukr: 'uk', vie: 'vi', ind: 'id',
    per: 'fa', fas: 'fa', ice: 'is', isl: 'is'
};

/** One code per language, whatever the source says: "fre", "fr-CA", "French" → "fr"; null for none or undefined. */
export function languageCode(language: string | null | undefined): string | null {
    const code = normalizeLanguage(language);
    if (!code) return null;
    const base = code.split(/[-_]/)[0];
    return ISO_639_2[base] ?? base;
}

/** The parts of a person's settings that say which languages they read. */
export interface PersonLanguageSources {
    /** "Languages I understand" (Jellyboost/Languages/Users/{id}), in the order the person gave. */
    understood?: readonly string[] | null
    /** The user's AudioLanguagePreference. */
    audioPreference?: string | null
    /** The user's SubtitleLanguagePreference. */
    subtitlePreference?: string | null
    /** The user's metadata language (Jellyboost), else none. */
    metadataLanguage?: string | null
}

/**
 * The languages of the person, as ISO 639-1 codes without repeats: the languages they understand, else their audio
 * preference, else their subtitle preference, else their metadata language. Empty when none is set.
 */
export function personLanguages(sources: PersonLanguageSources): string[] {
    const candidates: (readonly (string | null | undefined)[])[] = [
        sources.understood ?? [],
        [ sources.audioPreference ],
        [ sources.subtitlePreference ],
        [ sources.metadataLanguage ]
    ];
    for (const list of candidates) {
        const codes = list.map(languageCode).filter((c, i, all): c is string => !!c && all.indexOf(c) === i);
        if (codes.length) return codes;
    }
    return [];
}

export type ForYou =
    | { kind: 'audio', language: string }
    | { kind: 'subtitles', language: string }
    | { kind: 'nothing' };

/**
 * What the copy gives the person: audio in a language they read (their first such language), else subtitles in one,
 * else nothing. Null when the person's languages are unknown: the panel then says nothing rather than guess.
 */
export function forYou(tracks: Tracks, languages: readonly string[]): ForYou | null {
    if (!languages.length) return null;
    const audio = tracks.audio.map(languageCode);
    const subtitles = tracks.subtitles.map(languageCode);
    const heard = languages.find(l => audio.includes(l));
    if (heard) return { kind: 'audio', language: heard };
    const read = languages.find(l => subtitles.includes(l));
    if (read) return { kind: 'subtitles', language: read };
    return { kind: 'nothing' };
}
