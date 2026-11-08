import { describe, expect, it } from 'vitest';

import {
    audioEntries,
    audioLanguage,
    entryFor,
    forcedFor,
    subtitleAfterAudioChange,
    subtitleEntries,
    variantOf,
    type MenuStream
} from './trackMenu';

const video: MenuStream = { Index: 0, Type: 'Video', Codec: 'hevc' };
const audio = (Index: number, Language: string, extra: Partial<MenuStream> = {}): MenuStream =>
    ({ Index, Type: 'Audio', Language, Codec: 'eac3', Channels: 6, ...extra });
const sub = (Index: number, Language: string | null, extra: Partial<MenuStream> = {}): MenuStream =>
    ({ Index, Type: 'Subtitle', Language, Codec: 'subrip', ...extra });

const labels = (entries: { label: string }[]) => entries.map(e => e.label);

/** The Substance: English audio, an English forced track for the French lines, Spanish full subtitles. */
const substance: MenuStream[] = [
    video,
    audio(1, 'eng', { IsDefault: true }),
    sub(2, 'eng', { Title: 'English Forced', IsForced: true }),
    sub(3, 'eng'),
    sub(4, 'spa')
];

/** Mockingjay: FR Forced, FR Full, ENG Full, ENG SDH, and an English PGS. */
const mockingjay: MenuStream[] = [
    video,
    audio(1, 'eng', { IsDefault: true, Channels: 8, Codec: 'truehd' }),
    audio(2, 'eng', { Channels: 6, Codec: 'ac3' }),
    audio(3, 'fre', { Title: 'VFF' }),
    sub(4, 'fre', { Title: 'FR Forced' }),
    sub(5, 'fre', { Title: 'FR Full' }),
    sub(6, 'eng', { Title: 'ENG Full' }),
    sub(7, 'eng', { Title: 'ENG SDH' }),
    sub(8, 'eng', { Codec: 'PGSSUB', IsDefault: true })
];

/** A French-dubbed film: VFF, VFQ, the English original and its commentary; French forced and full, English full. */
const dubbed: MenuStream[] = [
    video,
    audio(1, 'fre', { Title: 'VFF', IsDefault: true }),
    audio(2, 'fre', { Title: 'VFQ' }),
    audio(3, 'eng', { Title: 'VO' }),
    audio(4, 'eng', { Title: 'Director\'s Commentary', Channels: 2 }),
    sub(5, 'fre', { Title: 'Forcés', IsForced: true }),
    sub(6, 'fre', { Codec: 'ass' }),
    sub(7, 'fre'),
    sub(8, 'eng', { IsExternal: true }),
    sub(9, 'eng', { Codec: 'ass', IsExternal: true })
];

/** Mission: Impossible - The Final Reckoning: VFF, VFQ and English audio; a forced and a full track per French variant. */
const reckoning: MenuStream[] = [
    video,
    audio(1, 'fra', { Title: 'FR VFF : AC3 5.1', IsDefault: true }),
    audio(2, 'fra', { Title: 'FR VFQ : AC3 5.1' }),
    audio(3, 'eng', { Title: 'ENG VO : AC3 5.1' }),
    sub(4, 'fra', { Title: 'FR VFF Forced : SRT', IsForced: true, IsDefault: true }),
    sub(5, 'fra', { Title: 'FR VFF Full : SRT' }),
    sub(6, 'fra', { Title: 'FR VFQ Forced : SRT', IsForced: true }),
    sub(7, 'fra', { Title: 'FR VFQ Full : SRT' }),
    sub(8, 'eng', { Title: 'ENG Full : SRT' })
];

describe('subtitleEntries', () => {
    it('The Substance: Off plays the English forced track, which is never listed', () => {
        const entries = subtitleEntries(substance, 'eng', { locale: 'en', offLabel: 'Off' });
        expect(labels(entries)).toEqual([ 'Off', 'English', 'Spanish' ]);
        expect(entries[0]).toMatchObject({ index: 2, off: true });
        expect(entryFor(entries, 2)?.off).toBe(true);
        expect(entryFor(entries, -1)?.off).toBe(true);
        expect(entryFor(entries, 4)?.label).toBe('Spanish');
    });

    it('The Substance with Spanish audio: Off plays nothing', () => {
        expect(subtitleEntries(substance, 'spa')[0].index).toBe(-1);
    });

    it('Mockingjay: one French entry, English and English [CC], text before PGS', () => {
        const entries = subtitleEntries(mockingjay, 'eng', { locale: 'fr' });
        expect(labels(entries)).toEqual([ 'Off', 'Français', 'Anglais', 'Anglais [CC]' ]);
        // no English forced track: Off is off
        expect(entries[0].index).toBe(-1);
        expect(entries[1].index).toBe(5);
        // the PGS is default-flagged, but text comes first
        expect(entries[2]).toMatchObject({ index: 6, indexes: [ 6, 8 ] });
        expect(entries[3]).toMatchObject({ index: 7, indexes: [ 7 ] });
        // the French forced track counts as Off
        expect(entryFor(entries, 4)?.off).toBe(true);
    });

    it('Mockingjay with French audio: Off plays FR Forced', () => {
        expect(subtitleEntries(mockingjay, 'fr')[0].index).toBe(4);
    });

    it('French-dubbed film: ASS before SRT, embedded before external', () => {
        const entries = subtitleEntries(dubbed, 'fre', { locale: 'fr' });
        expect(labels(entries)).toEqual([ 'Off', 'Français', 'Anglais' ]);
        expect(entries[0].index).toBe(5);
        expect(entries[1].index).toBe(6);
        expect(entries[2].index).toBe(9);
    });

    it('prefers the default-flagged text track, then embedded over external of the same format', () => {
        const entries = subtitleEntries([
            sub(1, 'eng', { Codec: 'ass' }),
            sub(2, 'eng', { IsDefault: true }),
            sub(3, 'fre', { IsExternal: true }),
            sub(4, 'fre')
        ], 'eng');
        expect(entries.map(e => e.index)).toEqual([ -1, 2, 4 ]);
    });

    it('a language with only SDH tracks has one plain entry', () => {
        const entries = subtitleEntries([ sub(1, 'eng', { IsHearingImpaired: true }) ], 'fre', { locale: 'en' });
        expect(labels(entries)).toEqual([ 'Off', 'English' ]);
        expect(entries[1].index).toBe(1);
    });

    it('hides tracks the server flagged forced by their line count', () => {
        const streams = [
            sub(1, 'eng', { Codec: 'ass', Title: 'Signs & Songs', IsForced: true }),
            sub(2, 'eng', { Codec: 'ass' })
        ];
        const entries = subtitleEntries(streams, 'eng');
        expect(entries.map(e => e.index)).toEqual([ 1, 2 ]);
        expect(entries[1].indexes).toEqual([ 2 ]);
    });

    it('the secondary menu: Off plays nothing', () => {
        expect(subtitleEntries(substance, 'eng', { plainOff: true })[0].index).toBe(-1);
    });
});

describe('forcedFor', () => {
    it('finds the forced track of the audio language', () => {
        expect(forcedFor(mockingjay, 'fre')?.Index).toBe(4);
        expect(forcedFor(mockingjay, 'eng')).toBeUndefined();
        expect(forcedFor(dubbed, 'fr-CA')?.Index).toBe(5);
    });

    it('falls back to a single forced track with no language', () => {
        expect(forcedFor([ sub(1, null, { IsForced: true }) ], 'eng')?.Index).toBe(1);
        expect(forcedFor([ sub(1, null, { IsForced: true }), sub(2, 'und', { IsForced: true }) ], 'eng')).toBeUndefined();
    });

    it('prefers text over image among forced tracks', () => {
        const streams = [ sub(1, 'eng', { IsForced: true, Codec: 'pgssub' }), sub(2, 'eng', { IsForced: true }) ];
        expect(forcedFor(streams, 'en')?.Index).toBe(2);
    });
});

describe('variants', () => {
    it('reads Québec and France from titles and codes, as the server does', () => {
        expect(variantOf(reckoning[2])).toBe('ca');
        expect(variantOf(reckoning[1])).toBe('fr');
        expect(variantOf({ Index: 1, Language: 'fr-CA' })).toBe('ca');
        expect(variantOf('fr-CA')).toBe('ca');
        expect(variantOf({ Index: 1, Title: 'TrueFrench' })).toBe('fr');
        expect(variantOf(reckoning[3])).toBeNull();
    });

    it('Mission: Impossible: the forced track of the playing variant', () => {
        expect(forcedFor(reckoning, reckoning[1])?.Index).toBe(4);
        expect(forcedFor(reckoning, reckoning[2])?.Index).toBe(6);
        expect(forcedFor(reckoning, reckoning[3])).toBeUndefined();
        // a language alone, without its variant: the first forced track of that language
        expect(forcedFor(reckoning, 'fr')?.Index).toBe(4);
    });

    it('Mission: Impossible: menus, and switching between dubs while subtitles are Off', () => {
        expect(labels(audioEntries(reckoning, { locale: 'fr' }))).toEqual([ 'Français', 'Français canadien', 'Anglais' ]);
        const entries = subtitleEntries(reckoning, reckoning[2], { locale: 'fr', offLabel: 'Désactivés' });
        expect(labels(entries)).toEqual([ 'Désactivés', 'Français', 'Anglais' ]);
        expect(entries[0].index).toBe(6);
        expect(subtitleAfterAudioChange(reckoning, 4, reckoning[2])).toBe(6);
        expect(subtitleAfterAudioChange(reckoning, 6, reckoning[1])).toBe(4);
        expect(subtitleAfterAudioChange(reckoning, 6, reckoning[3])).toBe(-1);
        expect(subtitleAfterAudioChange(reckoning, 8, reckoning[2])).toBeNull();
    });
});

describe('audioEntries', () => {
    it('Mockingjay: one English entry (default, then most channels), one French', () => {
        const entries = audioEntries(mockingjay, { locale: 'en' });
        expect(labels(entries)).toEqual([ 'English', 'French' ]);
        expect(entries[0]).toMatchObject({ index: 1, indexes: [ 1, 2 ] });
    });

    it('French-dubbed film: VFF and VFQ apart, the commentary on its own, named from its title', () => {
        const entries = audioEntries(dubbed, { locale: 'fr' });
        expect(labels(entries)).toEqual([ 'Français', 'Français canadien', 'Anglais', 'Anglais – Director\'s Commentary' ]);
        expect(entries.map(e => e.index)).toEqual([ 1, 2, 3, 4 ]);
        expect(audioLanguage(dubbed[2])).toBe('fr-CA');
    });

    it('keeps audio description apart', () => {
        const entries = audioEntries([ audio(1, 'eng'), audio(2, 'eng', { Title: 'Audio Description' }) ], { locale: 'en' });
        expect(labels(entries)).toEqual([ 'English', 'English – Audio Description' ]);
    });
});

describe('subtitleAfterAudioChange', () => {
    it('re-applies the forced track of the new audio while subtitles are Off', () => {
        expect(subtitleAfterAudioChange(mockingjay, -1, 'fre')).toBe(4);
        expect(subtitleAfterAudioChange(mockingjay, 4, 'eng')).toBe(-1);
        expect(subtitleAfterAudioChange(dubbed, 5, 'eng')).toBe(-1);
        expect(subtitleAfterAudioChange(dubbed, null, 'fr-CA')).toBe(5);
    });

    it('leaves full subtitles and an already right forced track alone', () => {
        expect(subtitleAfterAudioChange(mockingjay, 6, 'fre')).toBeNull();
        expect(subtitleAfterAudioChange(mockingjay, 4, 'fre')).toBeNull();
        expect(subtitleAfterAudioChange(mockingjay, -1, 'eng')).toBeNull();
    });
});
