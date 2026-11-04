/* eslint-disable compat/compat */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PreparedStreamHolder, type PreparedStream } from './controller';
import { parseMasterPlaylist, parseMediaPlaylist } from './hls';
import { buildPreparedKey } from './key';
import { prefetchStream } from './prefetch';

const BASE = 'https://srv/videos/1/master.m3u8?PlaySessionId=abc&ApiKey=k';

describe('hls parsing', () => {
    it('finds the first variant relative to the master URL', () => {
        const master = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\nmain.m3u8?PlaySessionId=abc\n#EXT-X-STREAM-INF:BANDWIDTH=2\nother.m3u8\n';
        expect(parseMasterPlaylist(master, BASE)).toBe('https://srv/videos/1/main.m3u8?PlaySessionId=abc');
        expect(parseMasterPlaylist('#EXTM3U\n#EXTINF:6,\n0.mp4', BASE)).toBeNull();
    });

    it('finds init map and first segment', () => {
        const media = '#EXTM3U\n#EXT-X-MAP:URI="-1.mp4?x=1"\n#EXTINF:6,\n0.mp4?x=1\n#EXTINF:6,\n1.mp4?x=1\n';
        const r = parseMediaPlaylist(media, 'https://srv/videos/1/main.m3u8', 1);
        expect(r.initUrl).toBe('https://srv/videos/1/-1.mp4?x=1');
        expect(r.segmentUrls).toEqual([ 'https://srv/videos/1/0.mp4?x=1' ]);
    });

    it('handles playlists without init map', () => {
        const r = parseMediaPlaylist('#EXTM3U\n#EXTINF:6,\nhls1/main/0.ts\n', 'https://srv/a/main.m3u8');
        expect(r.initUrl).toBeNull();
        expect(r.segmentUrls).toEqual([ 'https://srv/a/hls1/main/0.ts' ]);
    });
});

describe('buildPreparedKey', () => {
    it('differs on track / bitrate changes and ignores null vs undefined', () => {
        const a = buildPreparedKey({ itemId: 'i', maxBitrate: 100 });
        expect(buildPreparedKey({ itemId: 'i', maxBitrate: 100, audioStreamIndex: null, startPosition: undefined })).toBe(a);
        expect(buildPreparedKey({ itemId: 'i', maxBitrate: 100, audioStreamIndex: 2 })).not.toBe(a);
        expect(buildPreparedKey({ itemId: 'i', maxBitrate: 200 })).not.toBe(a);
    });
});

function res(body: string, ok = true): Response {
    return new Response(body, { status: ok ? 200 : 500 });
}

describe('prefetchStream', () => {
    it('requests master, variant, init and first segment in order', async () => {
        const fetchFn = vi.fn(async (url: string | URL | Request) => {
            const u = String(url);
            if (u.includes('master')) return res('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\nmain.m3u8?p=1');
            if (u.includes('main.m3u8')) return res('#EXTM3U\n#EXT-X-MAP:URI="init.mp4"\n#EXTINF:6,\n0.mp4');
            return res('data');
        });
        await prefetchStream({ url: BASE, isHls: true, fetchFn: fetchFn as unknown as typeof fetch });
        expect(fetchFn.mock.calls.map(c => String(c[0]))).toEqual([
            BASE,
            'https://srv/videos/1/main.m3u8?p=1',
            'https://srv/videos/1/init.mp4',
            'https://srv/videos/1/0.mp4'
        ]);
    });

    it('sends a Range request for direct play', async () => {
        const fetchFn = vi.fn(async () => res('x'));
        await prefetchStream({ url: 'https://srv/s.mkv', isHls: false, fetchFn: fetchFn as unknown as typeof fetch });
        expect((fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1].headers).toEqual({ Range: 'bytes=0-524287' });
    });

    it('rejects on HTTP errors', async () => {
        const fetchFn = vi.fn(async () => res('', false));
        await expect(prefetchStream({ url: BASE, isHls: true, fetchFn: fetchFn as unknown as typeof fetch })).rejects.toThrow();
    });
});

describe('PreparedStreamHolder', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    const stream: PreparedStream = { itemId: 'm', key: 'k', maxBitrate: 1, mediaSource: {}, url: 'u', isHls: true, playSessionId: 'ps' };
    const mk = (over = {}) => {
        const deps = {
            resolve: vi.fn(async () => stream),
            prefetch: vi.fn(async () => undefined),
            ping: vi.fn(async () => undefined),
            stopEncoding: vi.fn(async () => undefined),
            ...over
        };
        return { deps, holder: new PreparedStreamHolder(deps) };
    };

    it('prepares, keeps alive, and hands over on matching key', async () => {
        const { deps, holder } = mk({ keepAliveMs: 1000 });
        expect(await holder.prepare()).toBe(true);
        vi.advanceTimersByTime(2500);
        expect(deps.ping).toHaveBeenCalledTimes(2);
        expect(holder.take('m', 'k')).toBe(stream);
        vi.advanceTimersByTime(5000);
        expect(deps.ping).toHaveBeenCalledTimes(2);
        expect(deps.stopEncoding).not.toHaveBeenCalled();
    });

    it('stops the job when the key does not match', async () => {
        const { deps, holder } = mk();
        await holder.prepare();
        expect(holder.take('m', 'other')).toBeNull();
        expect(deps.stopEncoding).toHaveBeenCalledWith('ps');
    });

    it('discard stops the job', async () => {
        const { deps, holder } = mk();
        await holder.prepare();
        holder.discard();
        expect(deps.stopEncoding).toHaveBeenCalledWith('ps');
        expect(holder.peek('m')).toBeNull();
    });

    it('falls back (false) when prefetch fails, and cleans up the job', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const { deps, holder } = mk({ prefetch: vi.fn(() => Promise.reject(new Error('x'))) });
        expect(await holder.prepare()).toBe(false);
        await vi.advanceTimersByTimeAsync(0);
        expect(deps.stopEncoding).toHaveBeenCalledWith('ps');
        expect(holder.peek('m')).toBeNull();
    });

    it('falls back on timeout', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const { holder } = mk({ prefetch: vi.fn(() => new Promise<void>(() => undefined)), timeoutMs: 20000 });
        const p = holder.prepare();
        await vi.advanceTimersByTimeAsync(20001);
        expect(await p).toBe(false);
    });

    it('does nothing when resolve returns null', async () => {
        const { deps, holder } = mk({ resolve: vi.fn(async () => null) });
        expect(await holder.prepare()).toBe(false);
        expect(deps.prefetch).not.toHaveBeenCalled();
    });
});

/* eslint-enable compat/compat */
