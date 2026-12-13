import { type Gain, type Ladder, ladderLanguages, lastTier, missingFor, type TierContents, tierContents } from './ladder';
import { languageCode, type Tracks } from './tracks';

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

/** The better version as one person sees it. */
export interface BetterForPerson {
    /** What it adds that the person can use, in the ladder's order. Empty: nothing for them. */
    gains: Gain[]
    /** The person's languages that the copy lacks and that the ladder does not look for ("id"), in the person's order. */
    notSearched: string[]
}

/**
 * What the better version at `tier` brings to the person reading `languages`, from the copy's real tracks: audio or subtitles in
 * a language they read, and the original audio when that is all a standard tier adds. Null when the person's languages or the
 * tier's contents are unknown: the panel then speaks for the household.
 */
export function betterFor(ladder: Ladder, tier: number, tracks: Tracks, languages: readonly string[]): BetterForPerson | null {
    if (!languages.length) return null;
    const missing = missingFor(ladder, tier, tracks);
    if (!missing) return null;
    const gains: Gain[] = missing.length || ladder.original ? missing.filter(m => languages.includes(m.language)) : [ { kind: 'original' } ];
    const searched = ladderLanguages(ladder);
    const has = [ ...tracks.audio, ...tracks.subtitles ].map(languageCode);
    const notSearched = languages.filter(l => !searched.includes(l) && !has.includes(l));
    return { gains, notSearched };
}

/**
 * What moving a file from tier `from` to tier `to` brings the person reading `languages`, from the tiers' contents alone (for
 * a file whose tracks are not known, or the episodes of a season): audio or subtitles in a language they read, and the
 * original audio, which everybody wants. A file below the ladder has nothing. Null when the person's languages, or either
 * tier, are unknown: the panel then speaks for the household.
 */
export function tierGainsFor(ladder: Ladder, from: number, to: number, languages: readonly string[]): Gain[] | null {
    if (!languages.length || !Number.isInteger(from)) return null;
    const target = tierContents(ladder, to);
    if (!target) return null;
    const below: TierContents = { original: false, audio: [], subtitles: [] };
    const current = tierContents(ladder, from) ?? (from > lastTier(ladder) ? below : null);
    if (!current) return null;
    return [
        ...(target.original && !current.original ? [ { kind: 'original' as const } ] : []),
        ...target.audio.filter(l => languages.includes(l) && !current.audio.includes(l)).map(language => ({ kind: 'audio' as const, language })),
        ...target.subtitles.filter(l => languages.includes(l) && !current.subtitles.includes(l)).map(language => ({ kind: 'subtitles' as const, language }))
    ];
}

/** The gains of several files, once each, in the order first met. */
export function mergeGains(lists: readonly Gain[][]): Gain[] {
    const key = (g: Gain) => (g.kind === 'original' ? 'original' : `${g.kind}:${g.language}`);
    const seen = new Set<string>();
    return lists.flat().filter(g => !seen.has(key(g)) && !!seen.add(key(g)));
}
