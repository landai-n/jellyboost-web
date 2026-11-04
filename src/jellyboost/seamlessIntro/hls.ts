/* eslint-disable compat/compat -- URL is available in every supported browser */
/** Pure helpers to find the URLs hls.js would request first. */

export function resolveUrl(ref: string, base: string): string {
    return new URL(ref, base).toString();
}

function lines(text: string): string[] {
    return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
}

/** Returns the first variant playlist URL of a master playlist, or null if `text` is not a master playlist. */
export function parseMasterPlaylist(text: string, baseUrl: string): string | null {
    const all = lines(text);
    for (let i = 0; i < all.length; i++) {
        if (all[i].startsWith('#EXT-X-STREAM-INF')) {
            const next = all.slice(i + 1).find(l => !l.startsWith('#'));
            return next ? resolveUrl(next, baseUrl) : null;
        }
    }
    return null;
}

export interface MediaPlaylistTargets {
    initUrl: string | null
    segmentUrls: string[]
}

/** Extracts the fMP4 init segment (EXT-X-MAP) and the first `maxSegments` segment URLs of a media playlist. */
export function parseMediaPlaylist(text: string, baseUrl: string, maxSegments = 1): MediaPlaylistTargets {
    let initUrl: string | null = null;
    const segmentUrls: string[] = [];
    for (const line of lines(text)) {
        if (line.startsWith('#EXT-X-MAP')) {
            const m = /URI="([^"]+)"/.exec(line);
            if (m && !initUrl) initUrl = resolveUrl(m[1], baseUrl);
        } else if (!line.startsWith('#') && segmentUrls.length < maxSegments) {
            segmentUrls.push(resolveUrl(line, baseUrl));
        }
    }
    return { initUrl, segmentUrls };
}

/* eslint-enable compat/compat */
