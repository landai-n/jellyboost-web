import { DIRECT_PREFETCH_BYTES, SEGMENT_PREFETCH_BYTES } from './constants';
import { parseMasterPlaylist, parseMediaPlaylist } from './hls';

export interface PrefetchOptions {
    url: string
    isHls: boolean
    credentials?: RequestCredentials
    signal?: AbortSignal
    fetchFn?: typeof fetch
}

async function request(opts: PrefetchOptions, url: string, headers?: Record<string, string>): Promise<Response> {
    const res = await (opts.fetchFn ?? fetch)(url, { headers, credentials: opts.credentials, signal: opts.signal });
    if (!res.ok) throw new Error(`Prefetch failed (${res.status}): ${url}`);
    return res;
}

/** Reads up to `maxBytes` of the body, then cancels the rest. */
async function readUpTo(res: Response, maxBytes: number): Promise<number> {
    if (!res.body) {
        return (await res.arrayBuffer()).byteLength;
    }
    const reader = res.body.getReader();
    let total = 0;
    while (total < maxBytes) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
    }
    await reader.cancel().catch(() => undefined);
    return total;
}

/**
 * Warms the exact URLs the player will request, so the server's transcoding job is started
 * and the first media segment exists. Throws when anything fails.
 */
export async function prefetchStream(opts: PrefetchOptions): Promise<void> {
    if (!opts.isHls) {
        const res = await request(opts, opts.url, { Range: `bytes=0-${DIRECT_PREFETCH_BYTES - 1}` });
        await readUpTo(res, DIRECT_PREFETCH_BYTES);
        return;
    }

    const masterText = await (await request(opts, opts.url)).text();
    let mediaUrl = opts.url;
    let mediaText = masterText;
    const variant = parseMasterPlaylist(masterText, opts.url);
    if (variant) {
        mediaUrl = variant;
        mediaText = await (await request(opts, variant)).text();
    }

    const { initUrl, segmentUrls } = parseMediaPlaylist(mediaText, mediaUrl, 1);
    if (!segmentUrls.length) throw new Error('No segments in playlist');

    if (initUrl) {
        await readUpTo(await request(opts, initUrl), SEGMENT_PREFETCH_BYTES);
    }
    // The response only starts once the server has produced the segment.
    await readUpTo(await request(opts, segmentUrls[0]), SEGMENT_PREFETCH_BYTES);
}
