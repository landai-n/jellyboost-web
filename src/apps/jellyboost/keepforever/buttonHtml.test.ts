import { beforeEach, describe, expect, it, vi } from 'vitest';

const available = vi.hoisted(() => ({ value: undefined as boolean | undefined }));
const loaded = vi.hoisted(() => vi.fn());

vi.mock('../../../jellyboost/prune/keepForever', () => ({ keepForeverStore: { isAvailable: () => available.value } }));
vi.mock('./emby-keepforeverbutton', () => {
    loaded();
    return {};
});

import { keepForeverButtonHtml } from './buttonHtml';

const item = (Type: string) => ({ Id: 'abc123', ServerId: 'srv', Type });

describe('keepForeverButtonHtml', () => {
    beforeEach(() => {
        available.value = undefined;
        loaded.mockClear();
    });

    it.each([ 'Movie', 'Series', 'Season' ])('emits the button for a %s, with the heart\'s classes and a hidden start', type => {
        const html = keepForeverButtonHtml(item(type), 'cardOverlayButton itemAction', 'cardOverlayButtonIcon');
        expect(html).toContain('is="emby-keepforeverbutton"');
        expect(html).toContain('class="cardOverlayButton itemAction"');
        expect(html).toContain('data-id="abc123"');
        expect(html).toContain('data-serverid="srv"');
        expect(html).toContain('data-action="none"');
        expect(html).toContain('style="display:none"');
        expect(html).toContain('class="material-icons cardOverlayButtonIcon all_inclusive"');
    });

    it.each([ 'Episode', 'Person', 'Audio', 'MusicAlbum', 'MusicArtist', 'Folder', 'BoxSet', 'Playlist', 'Photo', '' ])('emits nothing for a %s', type => {
        expect(keepForeverButtonHtml(item(type), 'x')).toBe('');
    });

    it('emits nothing without an id', () => {
        expect(keepForeverButtonHtml({ Type: 'Movie' }, 'x')).toBe('');
    });

    it('emits nothing once the server is known to lack the feature, and keeps the plain icon class tidy', () => {
        available.value = false;
        expect(keepForeverButtonHtml(item('Movie'), 'x')).toBe('');

        available.value = true;
        expect(keepForeverButtonHtml(item('Movie'), 'x')).toContain('class="material-icons all_inclusive"');
    });

    it('does not load the element for items without a button', async () => {
        keepForeverButtonHtml(item('Episode'), 'x');
        await Promise.resolve();
        expect(loaded).not.toHaveBeenCalled();
    });
});
