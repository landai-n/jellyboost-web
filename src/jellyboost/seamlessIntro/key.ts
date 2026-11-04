export interface PreparedKeyInput {
    itemId: string
    mediaSourceId?: string | null
    audioStreamIndex?: number | null
    subtitleStreamIndex?: number | null
    startPosition?: number | null
    maxBitrate?: number | null
}

/** Everything that changes the PlaybackInfo / stream URL; a prepared stream is only reused on an exact match. */
export function buildPreparedKey(i: PreparedKeyInput): string {
    return [
        i.itemId,
        i.mediaSourceId ?? '',
        i.audioStreamIndex ?? '',
        i.subtitleStreamIndex ?? '',
        i.startPosition || 0,
        i.maxBitrate ?? ''
    ].join('|');
}
