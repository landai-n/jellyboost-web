import { languageCode, type Tracks } from './tracks';
import type { ReleasesItem } from './types';

// The tier ladder jellyboost-grab ranks files on, from the two lists set on its dashboard (tiers.py in jellyboost-grab):
//   required  the original audio, and subtitles in the first subtitle language (a title in a dub language: its audio only)
//   wants     in order: audio in each dub language but the original's, then subtitles in each other subtitle language
//             (all of them for a title in a dub language)
//   tier      1 + the missing wants read as a binary number, the first want weighing most: tiers 1..2^k;
//             last (2^k + 1): audio in the first subtitle language without its subtitles; floor (2^k + 2): below the ladder

/** The ladder of one title. Codes are ISO 639-1. */
export interface Ladder {
    /** Audio wanted in these languages besides the original, most important first. */
    dubs: string[]
    /** Subtitles wanted in these languages; the first one is required. */
    subs: string[]
    /** The dub language the title is in (its tiers then need that audio), else null: the standard ladder. */
    original: string | null
    /** No dub exists in the dub languages: their audio is out of reach, and the tiers count it as there. */
    dubNone: boolean
}

export interface Want {
    kind: 'audio' | 'subtitles'
    language: string
}

/** grab's defaults, which servers that do not send the lists, and the tiers Jellyboost measures itself, follow. */
const DEFAULT_DUBS = [ 'fr' ];
const DEFAULT_SUBS = [ 'en', 'fr' ];

const codes = (list: readonly string[] | null | undefined) =>
    (list ?? []).map(languageCode).filter((c, i, all): c is string => !!c && all.indexOf(c) === i);

/** The ladder of an item, from what the server sends. */
export function ladderOf(item: ReleasesItem): Ladder {
    const subs = codes(item.subLanguages);
    const dubs = subs.length ? codes(item.dubLanguages) : DEFAULT_DUBS;
    const original = item.ladder === 'standard' ? null : languageCode(item.ladderLanguage ?? item.ladder);
    return {
        dubs,
        subs: subs.length ? subs : DEFAULT_SUBS,
        original,
        // the dub status is known on the standard ladder only (a title in a dub language has its audio)
        dubNone: !original && item.items.length > 0 && item.items.every(i => i.dubStatus === 'none')
    };
}

/** The wants of the ladder, most important first. */
export function wantsOf(ladder: Ladder): Want[] {
    return [
        ...ladder.dubs.filter(d => d !== ladder.original).map(language => ({ kind: 'audio' as const, language })),
        ...(ladder.original ? ladder.subs : ladder.subs.slice(1)).map(language => ({ kind: 'subtitles' as const, language }))
    ];
}

/** The last acceptable tier (standard ladder: audio in the first subtitle language without its subtitles). */
export const lastTier = (ladder: Ladder): number => 2 ** wantsOf(ladder).length + 1;

/** What a tier gives: the original audio or not, then the other audio and the subtitle languages. */
export interface TierContents {
    original: boolean
    audio: string[]
    subtitles: string[]
    /** Last tier: the subtitles it lacks. */
    without?: string
}

/**
 * What a file at this (effective) tier has, in the ladder's order; null below the ladder or for an unknown tier. With no dub to
 * be had the audio wants count as met, so they are left out rather than promised.
 */
export function tierContents(ladder: Ladder, tier: number): TierContents | null {
    const wants = wantsOf(ladder);
    const last = lastTier(ladder);
    // the subtitle wants alone span 2^n tiers once the audio ones are met: a tier above that is the last one, renumbered
    const reachable = ladder.dubNone ? 2 ** wants.filter(w => w.kind === 'subtitles').length : last - 1;
    if (!ladder.original && (tier === last || (ladder.dubNone && tier > reachable && tier < last))) {
        return { original: false, audio: [ ladder.subs[0] ], subtitles: [], without: ladder.subs[0] };
    }
    if (!Number.isInteger(tier) || tier < 1 || tier >= last) return null;

    const missing = tier - 1;
    const have = wants.filter((w, i) => !(missing & (1 << (wants.length - 1 - i))) && !(ladder.dubNone && w.kind === 'audio'));
    const languages = (kind: Want['kind']) => have.filter(w => w.kind === kind).map(w => w.language);
    return {
        original: true,
        audio: ladder.original ? [ ladder.original, ...languages('audio') ] : languages('audio'),
        subtitles: ladder.original ? languages('subtitles') : [ ladder.subs[0], ...languages('subtitles') ]
    };
}

/** A gain a better version brings: audio or subtitles in a language, or the original audio (which the panel cannot see). */
export type Gain = Want | { kind: 'original' };

/**
 * What the file lacks to reach `tier`, from its real tracks, in the ladder's order: e.g. a copy with English audio and French
 * subtitles lacks English subtitles. Empty when nothing checkable is missing (the difference is then the original audio, which the
 * panel cannot tell); null when the tier has no contents to compare.
 */
export function missingFor(ladder: Ladder, tier: number, tracks: Tracks): Want[] | null {
    const contents = tierContents(ladder, tier);
    if (!contents?.original) return null;
    const audio = tracks.audio.map(languageCode);
    const subtitles = tracks.subtitles.map(languageCode);
    return [
        ...contents.audio.filter(l => !audio.includes(l)).map(language => ({ kind: 'audio' as const, language })),
        ...contents.subtitles.filter(l => !subtitles.includes(l)).map(language => ({ kind: 'subtitles' as const, language }))
    ];
}

/** Every language the ladder looks for. */
export const ladderLanguages = (ladder: Ladder): string[] =>
    [ ...ladder.dubs, ...ladder.subs, ...(ladder.original ? [ ladder.original ] : []) ].filter((l, i, all) => all.indexOf(l) === i);
