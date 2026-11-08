import { languageLabel } from '../languages/status';
import { isForced, languageCode, type StreamLike } from '../releases/tracks';

/**
 * The player's audio and subtitle menus: one entry per language in plain words ("Anglais", "Français"),
 * forced subtitles never listed (they are what "Off" plays when the audio has some).
 * The representative of a language follows the rule the server uses to pick the starting tracks
 * (`TrackChoice`, plan "Several tracks in one language").
 */

/** The parts of a Jellyfin media stream the menus read. */
export interface MenuStream extends StreamLike {
    Index: number
    Codec?: string | null
    DisplayTitle?: string | null
    IsDefault?: boolean | null
    IsExternal?: boolean | null
    IsHearingImpaired?: boolean | null
    IsTextSubtitleStream?: boolean | null
    Channels?: number | null
}

/** One line of a menu. */
export interface TrackEntry {
    /** The stream it plays (-1: no subtitles). */
    index: number
    /** The streams it stands for: it shows as selected while one of them plays. */
    indexes: number[]
    label: string
    /** ISO 639-1 code, with a region when the menu tells them apart ("fr-CA"); null when unknown. */
    language: string | null
    /** The "Off" line of the subtitle menu. */
    off?: boolean
}

export interface MenuOptions {
    /** The interface language, to name the languages. */
    locale?: string
    /** The word for "Off", in the interface language. */
    offLabel?: string
    /** "Off" plays nothing, even when the audio has a forced track (the secondary subtitle menu). */
    plainOff?: boolean
}

const TEXT_CODECS = new Set([ 'subrip', 'srt', 'ass', 'ssa', 'webvtt', 'vtt', 'mov_text', 'text', 'ttml', 'smi', 'sami' ]);
const IMAGE_CODECS = new Set([
    'pgs', 'pgssub', 'hdmv_pgs_subtitle', 'dvdsub', 'dvd_subtitle', 'vobsub', 'dvbsub', 'dvb_subtitle', 'xsub'
]);

const codecOf = (s: MenuStream) => (s.Codec ?? '').trim().toLowerCase();

/** Text subtitles show in every player as they are; image ones (PGS, VobSub) make the web player re-encode the video. */
function isText(s: MenuStream): boolean {
    const codec = codecOf(s);
    if (TEXT_CODECS.has(codec)) return true;
    if (IMAGE_CODECS.has(codec)) return false;
    return !!s.IsTextSubtitleStream;
}

/** ASS keeps the styling and where signs sit on screen, then SRT, then other text formats. */
function formatRank(s: MenuStream): number {
    const codec = codecOf(s);
    if (codec === 'ass' || codec === 'ssa') return 0;
    if (codec === 'subrip' || codec === 'srt') return 1;
    return 2;
}

/** Subtitles for the deaf and hard of hearing: flagged so, or titled "SDH", "CC", "HI"... */
export const isHearingImpaired = (s: MenuStream) =>
    !!s.IsHearingImpaired || /\b(sdh|cc|hi)\b|hearing|malentendant|sourds/i.test(s.Title ?? '');

/** Text before image; the default-flagged one, else ASS, else SRT; embedded before external; then the release's order. */
function compareSubtitles(a: MenuStream, b: MenuStream): number {
    return (Number(!isText(a)) - Number(!isText(b)))
        || (Number(!a.IsDefault) - Number(!b.IsDefault))
        || (formatRank(a) - formatRank(b))
        || (Number(!!a.IsExternal) - Number(!!b.IsExternal))
        || (a.Index - b.Index);
}

/** The track that stands for a group: full before forced and plain before SDH are settled by how groups are made. */
export const pickRepresentative = <T extends MenuStream>(streams: readonly T[]): T | undefined =>
    [ ...streams ].sort(compareSubtitles)[0];

const subtitlesOf = <T extends MenuStream>(streams: readonly T[] | null | undefined) =>
    (streams ?? []).filter(s => s.Type === 'Subtitle' || s.Type == null);

/** The audio a subtitle goes with: its stream (language and title), or only a language code. */
export type AudioLike = MenuStream | string | null | undefined;

const QUEBEC = /\bvfq\b|canad|qu[ée]b/i;
const FRANCE = /\bvff\b|\bvf2\b|truefrench|\(france\)/i;

/** The regional variant a track names, as the server reads it: 'ca' for Québec (VFQ), 'fr' for France (VFF); else null. */
export function variantOf(track: AudioLike): 'ca' | 'fr' | null {
    if (!track) return null;
    const language = (typeof track === 'string' ? track : track.Language ?? '').trim();
    const title = typeof track === 'string' ? '' : track.Title ?? '';
    if (/^(fr[-_]ca|vfq)$/i.test(language) || QUEBEC.test(title)) return 'ca';
    if (/^(fr[-_]fr|vff)$/i.test(language) || FRANCE.test(title)) return 'fr';
    return null;
}

/**
 * The forced subtitle for the audio: the file's forced track in its language (the one of the same variant first, VFQ with
 * VFQ; then text before image, embedded before external, the release's order), else its single forced track with no
 * language; undefined when there is none. Same rule as the server's `TrackRules.ForcedFor`.
 */
export function forcedFor<T extends MenuStream>(streams: readonly T[] | null | undefined, audio: AudioLike): T | undefined {
    // the server flags every forced track, those found by title or line count included
    const forced = subtitlesOf(streams).filter(isForced);
    const code = languageCode(typeof audio === 'string' ? audio : audio?.Language);
    const variant = variantOf(audio);
    const same = code ? forced.filter(s => languageCode(s.Language) === code) : [];
    if (same.length) {
        return [ ...same ].sort((a, b) =>
            (Number(!variant || variantOf(a) !== variant) - Number(!variant || variantOf(b) !== variant))
            || (Number(!isText(a)) - Number(!isText(b)))
            || (Number(!!a.IsExternal) - Number(!!b.IsExternal))
            || (a.Index - b.Index))[0];
    }
    const unnamed = forced.filter(s => !languageCode(s.Language));
    return unnamed.length === 1 ? unnamed[0] : undefined;
}

const nameOf = (code: string | null, s: MenuStream, locale: string | undefined) =>
    code ? languageLabel(code, locale ?? 'en') : (s.Title || s.DisplayTitle || '?');

/** "Off", then one entry per language in the release's order; "[CC]" only for a language with both plain and SDH. */
export function subtitleEntries(
    streams: readonly MenuStream[] | null | undefined,
    playingAudio: AudioLike,
    options: MenuOptions = {}
): TrackEntry[] {
    const subtitles = subtitlesOf(streams);
    const forced = options.plainOff ? undefined : forcedFor(subtitles, playingAudio);
    const entries: TrackEntry[] = [ {
        index: forced?.Index ?? -1,
        indexes: [ -1, ...subtitles.filter(isForced).map(s => s.Index) ],
        label: options.offLabel ?? 'Off',
        language: null,
        off: true
    } ];

    const groups = new Map<string, MenuStream[]>();
    for (const s of subtitles.filter(t => !isForced(t))) {
        const key = languageCode(s.Language) ?? '';
        groups.set(key, [ ...(groups.get(key) ?? []), s ]);
    }
    for (const [ key, group ] of groups) {
        const code = key || null;
        const plain = group.filter(s => !isHearingImpaired(s));
        const sdh = group.filter(isHearingImpaired);
        const parts = plain.length && sdh.length ? [ plain, sdh ] : [ group ];
        parts.forEach((part, i) => {
            const best = pickRepresentative(part);
            if (!best) return;
            const name = nameOf(code, best, options.locale);
            entries.push({
                index: best.Index,
                indexes: part.map(s => s.Index),
                label: i ? `${name} [CC]` : name,
                language: code
            });
        });
    }
    return entries;
}

/** Commentary and audio description keep their own entry, named from their title. */
function audioKind(s: MenuStream): 'commentary' | 'description' | null {
    const title = s.Title ?? '';
    if (/comment/i.test(title)) return 'commentary';
    if (/audio.?descri|descripti|visually.impaired|malvoyant/i.test(title) || /\bAD\b/.test(title)) return 'description';
    return null;
}

/** The language of an audio track, Québec dubs ("VFQ", "fr-CA") told apart from French ones. */
export function audioLanguage(s: MenuStream | null | undefined): string | null {
    if (!s) return null;
    const code = languageCode(s.Language);
    if (code === 'fr' && variantOf(s) === 'ca') {
        return 'fr-CA';
    }
    return code;
}

/** The default-flagged one, then most channels, then the release's order. */
function compareAudio(a: MenuStream, b: MenuStream): number {
    return (Number(!a.IsDefault) - Number(!b.IsDefault))
        || ((b.Channels ?? 0) - (a.Channels ?? 0))
        || (a.Index - b.Index);
}

/** One entry per language (and per commentary or audio description), in the release's order. */
export function audioEntries(streams: readonly MenuStream[] | null | undefined, options: MenuOptions = {}): TrackEntry[] {
    const audio = (streams ?? []).filter(s => s.Type === 'Audio' || s.Type == null);
    const groups = new Map<string, MenuStream[]>();
    for (const s of audio) {
        const kind = audioKind(s);
        // a commentary is its own entry, whatever else shares its language
        const key = kind ? `${kind}:${s.Index}` : (audioLanguage(s) ?? '');
        groups.set(key, [ ...(groups.get(key) ?? []), s ]);
    }
    return [ ...groups.values() ].map(group => {
        const best = [ ...group ].sort(compareAudio)[0];
        const code = audioLanguage(best);
        const name = nameOf(code, best, options.locale);
        const title = (best.Title ?? '').trim();
        return {
            index: best.Index,
            indexes: group.map(s => s.Index),
            label: audioKind(best) && code && title ? `${name} – ${title}` : name,
            language: code
        };
    });
}

/** The entry playing `index` (-1 or null: no subtitles), if any. */
export const entryFor = (entries: readonly TrackEntry[], index: number | null | undefined): TrackEntry | undefined =>
    entries.find(e => e.indexes.includes(index ?? -1));

/**
 * The subtitle to play after the audio changed: its forced track while subtitles are "Off" (or -1), unchanged (null) when
 * full subtitles are on or the forced track is already the right one.
 */
export function subtitleAfterAudioChange(
    streams: readonly MenuStream[] | null | undefined,
    subtitleIndex: number | null | undefined,
    newAudio: AudioLike
): number | null {
    const current = subtitleIndex ?? -1;
    const off = subtitleEntries(streams, newAudio)[0];
    if (!off.indexes.includes(current)) return null;
    return off.index === current ? null : off.index;
}
