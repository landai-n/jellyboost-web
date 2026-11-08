import { describe, expect, it } from 'vitest';

import { posterUrl } from './poster';

const build = (id: string, tag: string, maxWidth: number) => `/Items/${id}/Images/Primary?tag=${tag}&maxWidth=${maxWidth}`;

describe('posterUrl', () => {
    it('shows the library poster of a title in the library', () => {
        expect(posterUrl({ jellyfinId: 'abc', posterImageTag: 'jblfr_1', posterPath: '/tmdb.jpg' }, build))
            .toBe('/Items/abc/Images/Primary?tag=jblfr_1&maxWidth=400');
    });

    it('shows the predicted TMDB poster otherwise', () => {
        expect(posterUrl({ jellyfinId: null, posterImageTag: null, posterPath: '/tmdb.jpg' }, build))
            .toBe('https://image.tmdb.org/t/p/w342/tmdb.jpg');
        // in the library without an image of its own, or no server connection
        expect(posterUrl({ jellyfinId: 'abc', posterImageTag: null, posterPath: '/tmdb.jpg' }, build))
            .toBe('https://image.tmdb.org/t/p/w342/tmdb.jpg');
        expect(posterUrl({ jellyfinId: 'abc', posterImageTag: 't', posterPath: '/tmdb.jpg' }, () => undefined))
            .toBe('https://image.tmdb.org/t/p/w342/tmdb.jpg');
        expect(posterUrl({ jellyfinId: null, posterPath: null }, build)).toBeUndefined();
    });
});
