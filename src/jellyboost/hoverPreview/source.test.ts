import { describe, expect, it } from 'vitest';

import { audioToSwitchTo, directMime, expandedWidth, playsItself, youTubeTrailers, youTubeId } from './source';

describe('youTubeId', () => {
    it('reads watch, short, embed and shorts links', () => {
        expect(youTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
        expect(youTubeId('https://www.youtube.com/watch?feature=x&v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
        expect(youTubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
        expect(youTubeId('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
        expect(youTubeId('https://youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    });

    it('ignores other links', () => {
        expect(youTubeId('https://vimeo.com/123')).toBeNull();
        expect(youTubeId(null)).toBeNull();
    });
});

describe('what plays', () => {
    it('episodes play themselves, movies and series a trailer', () => {
        expect(playsItself({ Type: 'Episode' })).toBe(true);
        expect(playsItself({ Type: 'Movie' })).toBe(false);
        expect(playsItself({ Type: 'Series' })).toBe(false);
    });

    it('lists the embeddable remote trailers in order, without repeats', () => {
        expect(youTubeTrailers({ RemoteTrailers: [
            { Url: 'https://vimeo.com/1' },
            { Url: 'https://youtu.be/abcdefghijk' },
            { Url: 'https://www.youtube.com/watch?v=bbbbbbbbbbb' },
            { Url: 'https://www.youtube.com/watch?v=abcdefghijk' }
        ] })).toEqual(['abcdefghijk', 'bbbbbbbbbbb']);
        expect(youTubeTrailers({})).toEqual([]);
    });
});

describe('directMime', () => {
    const streams = (video: string, audio?: string) => [
        { Type: 'Video', Codec: video },
        ...(audio ? [{ Type: 'Audio', Codec: audio }] : [])
    ];

    it('names the container and codecs for the browser', () => {
        expect(directMime({ Container: 'mkv', MediaStreams: streams('h264', 'aac') }))
            .toBe('video/x-matroska; codecs="avc1.640028, mp4a.40.2"');
        expect(directMime({ Container: 'mov,mp4,m4a', MediaStreams: streams('hevc', 'eac3') }))
            .toBe('video/mp4; codecs="hvc1.1.6.L120.90, ec-3"');
        expect(directMime({ Container: 'webm', MediaStreams: streams('vp9') }))
            .toBe('video/webm; codecs="vp09.00.40.08"');
    });

    it('leaves to the server what the browser has no name for', () => {
        expect(directMime({ Container: 'mkv', MediaStreams: streams('h264', 'dts') })).toBeNull();
        expect(directMime({ Container: 'avi', MediaStreams: streams('h264', 'aac') })).toBeNull();
        expect(directMime({ Container: 'mkv', MediaStreams: streams('mpeg2video', 'aac') })).toBeNull();
        expect(directMime(undefined)).toBeNull();
    });
});

describe('expandedWidth', () => {
    it('turns a poster into a 16:9 frame of the same height', () => {
        expect(expandedWidth({ width: 200, height: 300 }, 1000)).toBe(533);
    });

    it('widens a landscape card by half', () => {
        expect(expandedWidth({ width: 300, height: 169 }, 1000)).toBe(450);
    });

    it('stays under the limit, never narrower than the card', () => {
        expect(expandedWidth({ width: 200, height: 300 }, 400)).toBe(400);
        expect(expandedWidth({ width: 500, height: 300 }, 400)).toBe(500);
    });
});

describe('audioToSwitchTo', () => {
    const tracks = [
        { Type: 'Video', Index: 0 },
        { Type: 'Audio', Index: 1, IsDefault: true },
        { Type: 'Audio', Index: 2, IsDefault: false }
    ];

    it('asks for the track the server picked when the browser would play another', () => {
        expect(audioToSwitchTo({ DefaultAudioStreamIndex: 2, MediaStreams: tracks })).toBe(2);
    });

    it('leaves the browser alone when it plays the right track', () => {
        expect(audioToSwitchTo({ DefaultAudioStreamIndex: 1, MediaStreams: tracks })).toBeNull();
        expect(audioToSwitchTo({ DefaultAudioStreamIndex: 1, MediaStreams: tracks.map(t => ({ ...t, IsDefault: false })) })).toBeNull();
        expect(audioToSwitchTo({ DefaultAudioStreamIndex: 1, MediaStreams: tracks.slice(0, 2) })).toBeNull();
        expect(audioToSwitchTo({ MediaStreams: tracks })).toBeNull();
        expect(audioToSwitchTo(undefined)).toBeNull();
    });
});
