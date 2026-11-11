import { describe, expect, it } from 'vitest';

import { episodePlaceholders, isMoving, placeAmong, seasonPlaceholders } from './place';
import type { MissingSeason } from './types';

const season = (seasonNumber: number, state: MissingSeason['state']): MissingSeason => ({
    seasonNumber, name: null, episodeCount: 3, missingCount: 0, state, progress: null, episodes: null
});

describe('placeAmong', () => {
    const real = [ { id: 'a', number: 1 }, { id: 'b', number: 4 }, { id: 'c', number: 5 } ];

    it('puts each placeholder before the first real item with a higher number', () => {
        expect(placeAmong(real, [ 6, 3, 2 ], n => n)).toEqual([
            { item: 2, before: 'b' },
            { item: 3, before: 'b' },
            { item: 6, before: null }
        ]);
    });

    it('drops a placeholder for a number the page already shows', () => {
        expect(placeAmong(real, [ 4, 0 ], n => n)).toEqual([ { item: 0, before: 'a' } ]);
    });

    it('appends everything when the page has no real item', () => {
        expect(placeAmong([], [ 2, 1 ], n => n)).toEqual([ { item: 1, before: null }, { item: 2, before: null } ]);
    });
});

describe('placeholders', () => {
    it('lists the seasons that are not all there', () => {
        const seasons = [ season(1, 'available'), season(2, 'partial'), season(3, 'missing'), season(4, 'requested'), season(5, 'upcoming') ];
        expect(seasonPlaceholders(seasons).map(s => s.seasonNumber)).toEqual([ 2, 3, 4, 5 ]);
    });

    it('lists the episodes Jellyfin does not have', () => {
        const s = season(1, 'partial');
        s.episodes = [ 'available', 'missing', 'upcoming', 'downloading' ].map((state, i) => ({
            season: 1, episode: i + 1, name: null, airDate: null, state: state as MissingSeason['state'], progress: null
        }));
        expect(episodePlaceholders(s).map(e => e.episode)).toEqual([ 2, 3, 4 ]);
        expect(episodePlaceholders(undefined)).toEqual([]);
    });

    it('keeps refreshing only while something is on its way', () => {
        expect([ 'requested', 'downloading', 'missing', 'upcoming' ].map(s => isMoving(s as MissingSeason['state']))).toEqual([ true, true, false, false ]);
    });
});
