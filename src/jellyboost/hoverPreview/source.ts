/** Pure helpers: what a hover preview plays for an item. */

export interface PreviewMediaSource {
    Id?: string | null
    Container?: string | null
    /** The audio track the server picked for this person (their audio language, else the file's default). */
    DefaultAudioStreamIndex?: number | null
    MediaStreams?: { Type?: string | null, Codec?: string | null, Index?: number | null, IsDefault?: boolean | null }[] | null
}

export interface PreviewItem {
    Id?: string | null
    Type?: string | null
    LocalTrailerCount?: number | null
    RemoteTrailers?: { Url?: string | null }[] | null
    MediaSources?: PreviewMediaSource[] | null
}

/** Card types that get a hover preview. */
export const PREVIEW_TYPES = ['Movie', 'Series', 'Episode'];

/** Episodes play themselves from the start; movies and series play a trailer. */
export function playsItself(item: PreviewItem): boolean {
    return item.Type === 'Episode';
}

/** The YouTube video id of a trailer URL (watch, youtu.be, embed or shorts links), else null. */
export function youTubeId(url: string | null | undefined): string | null {
    if (!url) return null;
    const m = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|v\/)|youtu\.be\/)([\w-]{11})/i.exec(url);
    return m ? m[1] : null;
}

/** The remote trailers that can be embedded, in order, without repeats (a blocked one gives way to the next). */
export function youTubeTrailers(item: PreviewItem): string[] {
    const ids: string[] = [];
    for (const t of item.RemoteTrailers ?? []) {
        const id = youTubeId(t.Url);
        if (id && !ids.includes(id)) ids.push(id);
    }
    return ids;
}

const CONTAINER_MIME: Record<string, string> = {
    mkv: 'video/x-matroska',
    webm: 'video/webm',
    mp4: 'video/mp4',
    m4v: 'video/mp4',
    mov: 'video/mp4'
};
const VIDEO_CODEC: Record<string, string> = {
    h264: 'avc1.640028',
    hevc: 'hvc1.1.6.L120.90',
    h265: 'hvc1.1.6.L120.90',
    av1: 'av01.0.08M.08',
    vp9: 'vp09.00.40.08',
    vp8: 'vp8'
};
const AUDIO_CODEC: Record<string, string> = {
    aac: 'mp4a.40.2',
    mp3: 'mp3',
    opus: 'opus',
    vorbis: 'vorbis',
    flac: 'flac',
    ac3: 'ac-3',
    eac3: 'ec-3'
};

/**
 * The MIME type (with codecs) to ask the browser about before playing the file as it is, or null when
 * the container or a codec has no browser name (DTS, TrueHD, AVI...): those go through the server.
 */
export function directMime(source: PreviewMediaSource | undefined): string | null {
    if (!source?.Container) return null;
    const container = source.Container.toLowerCase().split(',').find(c => CONTAINER_MIME[c]);
    if (!container) return null;
    const streams = source.MediaStreams ?? [];
    const video = VIDEO_CODEC[streams.find(s => s.Type === 'Video')?.Codec?.toLowerCase() ?? ''];
    if (!video) return null;
    const audioCodec = streams.find(s => s.Type === 'Audio')?.Codec?.toLowerCase();
    const audio = audioCodec ? AUDIO_CODEC[audioCodec] : undefined;
    if (audioCodec && !audio) return null;
    return `${CONTAINER_MIME[container]}; codecs="${[video, audio].filter(Boolean).join(', ')}"`;
}

/**
 * The audio track to ask the server for when it is not the one the browser plays by itself (the file's default
 * track, else its first): an episode in French and English, played to someone who listens in English. Null when the
 * browser's own choice is the right one.
 */
export function audioToSwitchTo(source: PreviewMediaSource | undefined): number | null {
    const wanted = source?.DefaultAudioStreamIndex;
    const audio = (source?.MediaStreams ?? []).filter(s => s.Type === 'Audio');
    if (wanted == null || wanted < 0 || audio.length < 2 || !audio.some(s => s.Index === wanted)) return null;
    const played = audio.find(s => s.IsDefault) ?? audio[0];
    return played.Index === wanted ? null : wanted;
}

/**
 * The inline width a hovered card grows to, keeping its height: 16:9 at least, half as wide again at
 * least (landscape cards), never more than `maxWidth`.
 */
export function expandedWidth(card: { width: number, height: number }, maxWidth: number): number {
    return Math.round(Math.min(Math.max(card.height * 16 / 9, card.width * 1.5), Math.max(card.width, maxWidth)));
}
