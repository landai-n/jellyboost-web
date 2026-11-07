/* eslint-disable compat/compat, sonarjs/no-clear-text-protocols -- test fixtures: plain-http hosts, and fetch/URLSearchParams run in jsdom */
import { describe, expect, it } from 'vitest';

import {
    changeGenre,
    changeQuery,
    changeSort,
    changeTab,
    changeType,
    defaultViewState,
    featuredRows,
    flattenPages,
    nextPage,
    openRow,
    parseViewState,
    serviceRows,
    toSearchParams,
    validGenre
} from './catalogState';
import type { DiscoverItem, RowInfo } from './types';

const row = (patch: Partial<RowInfo>): RowInfo => ({ id: 'r', kind: 'new', providerId: 8, providerName: 'Netflix', mediaType: 'all', ...patch });
const item = (tmdbId: number, mediaType: DiscoverItem['mediaType'] = 'movie') => ({ tmdbId, mediaType } as DiscoverItem);

describe('view state', () => {
    it('starts on Featured, popular, all genres', () => {
        expect(defaultViewState('tv')).toEqual({ type: 'tv', tab: 'featured', sort: 'popular', genre: null });
    });

    it('resets the genre when the media type changes (genre ids differ)', () => {
        const s = { ...defaultViewState('movie'), tab: '8', genre: 28, sort: 'rated' as const };
        expect(changeType(s, 'tv')).toEqual({ type: 'tv', tab: '8', sort: 'rated', genre: null });
        expect(changeType(s, 'movie')).toBe(s);
    });

    it('starts a service from its defaults', () => {
        const s = { ...defaultViewState('tv'), tab: '8', genre: 28, sort: 'rated' as const, rowId: 'x' };
        expect(changeTab(s, '119')).toEqual({ type: 'tv', tab: '119', sort: 'popular', genre: null });
    });

    it('searches within the media type and leaves the search for a tab', () => {
        const s = changeQuery({ ...defaultViewState('tv'), tab: '8' }, '  derry ');
        expect(s).toEqual({ type: 'tv', tab: '8', sort: 'popular', genre: null, query: 'derry' });
        expect(changeType(s, 'movie').query).toBe('derry');
        expect(changeTab(s, '119').query).toBeUndefined();
        expect(changeQuery(s, '   ').query).toBeUndefined();
    });

    it('changes sort and genre independently', () => {
        const s = { ...defaultViewState(), tab: '8' };
        expect(changeSort(s, 'recent').sort).toBe('recent');
        expect(changeGenre(s, 35).genre).toBe(35);
        expect(openRow(s, 'top10-8-all').rowId).toBe('top10-8-all');
    });

    it('drops a genre the media type does not have', () => {
        const genres = [ { id: 28, name: 'Action' } ];
        expect(validGenre(28, genres)).toBe(28);
        expect(validGenre(99, genres)).toBeNull();
        expect(validGenre(null, genres)).toBeNull();
        expect(validGenre(28, undefined)).toBeNull();
    });
});

describe('URL round trip', () => {
    it('leaves defaults out', () => {
        expect(toSearchParams(defaultViewState('movie')).toString()).toBe('type=movie');
        expect(toSearchParams({ type: 'tv', tab: '8', sort: 'recent', genre: 18 }).toString()).toBe('type=tv&tab=8&sort=recent&genre=18');
        expect(toSearchParams({ ...defaultViewState('tv'), rowId: 'top10-8-all' }).toString()).toBe('type=tv&row=top10-8-all');
    });

    it('keeps the search in the URL', () => {
        const s = { ...defaultViewState('movie'), query: 'la haine' };
        expect(toSearchParams(s).toString()).toBe('type=movie&q=la+haine');
        expect(parseViewState(toSearchParams(s))).toEqual(s);
        expect(parseViewState(new URLSearchParams('q=%20%20')).query).toBeUndefined();
    });

    it('parses what it wrote', () => {
        const s = { type: 'tv' as const, tab: '337', sort: 'rated' as const, genre: 18 };
        expect(parseViewState(toSearchParams(s))).toEqual({ ...s, rowId: undefined });
    });

    it('ignores invalid values', () => {
        const s = parseViewState(new URLSearchParams('type=anime&tab=netflix&sort=cheap&genre=-4'), 'tv');
        expect(s).toEqual({ type: 'tv', tab: 'featured', rowId: undefined, sort: 'popular', genre: null });
    });
});

describe('rows', () => {
    const rows = [
        row({ id: 'a', kind: 'top10' }),
        row({ id: 'b', kind: 'new', mediaType: 'tv' }),
        row({ id: 'c', kind: 'recent' }),
        row({ id: 'd', kind: 'new', providerId: 119, mediaType: 'movie' })
    ];

    it('keeps Top 10 and new releases on Featured, for the media type', () => {
        expect(featuredRows(rows, 'movie').map(r => r.id)).toEqual([ 'a', 'd' ]);
        expect(featuredRows(rows, 'tv').map(r => r.id)).toEqual([ 'a', 'b' ]);
    });

    it('shows a service its own rows', () => {
        expect(serviceRows(rows, 'movie', 8).map(r => r.id)).toEqual([ 'a', 'c' ]);
        expect(serviceRows(rows, 'movie', 119).map(r => r.id)).toEqual([ 'd' ]);
    });
});

describe('infinite scroll', () => {
    it('skips titles already shown, keeping the first occurrence', () => {
        const pages = [ { items: [ item(1), item(2) ] }, { items: [ item(2), item(3), item(1, 'tv') ] } ];
        expect(flattenPages(pages).map(i => `${i.mediaType}:${i.tmdbId}`)).toEqual([ 'movie:1', 'movie:2', 'movie:3', 'tv:1' ]);
    });

    it('asks for the next page until the last', () => {
        expect(nextPage({ page: 1, totalPages: 3 })).toBe(2);
        expect(nextPage({ page: 3, totalPages: 3 })).toBeUndefined();
    });
});

/* eslint-enable compat/compat, sonarjs/no-clear-text-protocols */
