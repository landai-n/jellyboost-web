import { languageCode, missingFor, type MissingTrack, type Tracks } from './tracks';
import type { TierLadder } from './types';

export { languageCode };

// The "for you" line of the panel: the household tier says how well the copy serves everybody; this line says
// whether it works for the person looking, from the file's real tracks and the languages that person reads.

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

/** The languages the tiers look for: a better version can only bring these. */
export const SEARCHED_LANGUAGES: readonly string[] = [ 'fr', 'en' ];

/** What a better version brings: a track the tiers check, or the original audio (the one difference the panel cannot see). */
export type Gain = MissingTrack | 'originalAudio';

/** The better version as one person sees it. */
export interface BetterForPerson {
    /** What it adds that the person can use, in the tier's order. Empty: nothing for them. */
    gains: Gain[]
    /** The person's languages that the copy lacks and that no search looks for ("id"), in the person's order. */
    notSearched: string[]
}

const GAIN_LANGUAGE: Record<MissingTrack, string> = { frenchAudio: 'fr', englishSubtitles: 'en', frenchSubtitles: 'fr' };

/**
 * What the better version at `tier` brings to the person reading `languages`, from the copy's real tracks: French audio
 * or subtitles only for someone who reads French, English subtitles only for someone who reads English, and the original
 * audio when that is all the standard ladder's tier adds. Null when the person's languages or the tier's needs are unknown:
 * the panel then speaks for the household.
 */
export function betterFor(ladder: TierLadder, tier: number, tracks: Tracks, languages: readonly string[]): BetterForPerson | null {
    if (!languages.length) return null;
    const missing = missingFor(ladder, tier, tracks);
    if (!missing) return null;
    let gains: Gain[] = missing.filter(m => languages.includes(GAIN_LANGUAGE[m]));
    // every checkable track is there: on the standard ladder the tier still above is the original audio
    if (!missing.length && ladder === 'standard') gains = [ 'originalAudio' ];
    const has = [ ...tracks.audio, ...tracks.subtitles ].map(languageCode);
    const notSearched = languages.filter(l => !SEARCHED_LANGUAGES.includes(l) && !has.includes(l));
    return { gains, notSearched };
}
