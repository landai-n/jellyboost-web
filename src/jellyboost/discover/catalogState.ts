import type { CatalogSort, DiscoverItem, GenreInfo, MediaType, RowInfo } from './types';
import { itemKey } from './status';

export const FEATURED = 'featured';
export const CATALOG_SORTS: readonly CatalogSort[] = [ 'popular', 'recent', 'rated' ];

/** What the Discover page shows: movies or series, "À la une" or one service, a "see all" row, a search. */
export interface ViewState {
    type: MediaType
    /** `featured` or a TMDB provider id. */
    tab: string
    /** Set when showing the full grid of one row. */
    rowId?: string
    sort: CatalogSort
    genre: number | null
    /** Set while searching every service; the tab comes back when it is cleared. */
    query?: string
}

export const DEFAULT_SORT: CatalogSort = 'popular';

export const defaultViewState = (type: MediaType = 'movie'): ViewState => ({
    type,
    tab: FEATURED,
    sort: DEFAULT_SORT,
    genre: null
});

export const isMediaType = (value: unknown): value is MediaType => value === 'movie' || value === 'tv';
export const isSort = (value: unknown): value is CatalogSort => CATALOG_SORTS.includes(value as CatalogSort);

/** Reads a view from URL parameters, ignoring invalid values (a link can be edited by hand). */
export function parseViewState(params: URLSearchParams, fallbackType: MediaType = 'movie'): ViewState {
    const type = params.get('type');
    const tab = params.get('tab');
    const sort = params.get('sort');
    const genre = Number.parseInt(params.get('genre') ?? '', 10);
    const row = params.get('row');
    const query = params.get('q')?.trim();

    return {
        type: isMediaType(type) ? type : fallbackType,
        tab: tab && /^\d+$/.test(tab) ? tab : FEATURED,
        rowId: row || undefined,
        sort: isSort(sort) ? sort : DEFAULT_SORT,
        genre: Number.isInteger(genre) && genre > 0 ? genre : null,
        query: query || undefined
    };
}

/** The shortest URL parameters that give `state` back: defaults are left out. */
export function toSearchParams(state: ViewState): URLSearchParams {
    const params = new URLSearchParams(); // eslint-disable-line compat/compat
    params.set('type', state.type);
    if (state.rowId) {
        params.set('row', state.rowId);
        return params;
    }

    if (state.tab !== FEATURED) {
        params.set('tab', state.tab);
        if (state.sort !== DEFAULT_SORT) params.set('sort', state.sort);
        if (state.genre) params.set('genre', String(state.genre));
    }

    if (state.query) params.set('q', state.query);
    return params;
}

/** Movies and series are never mixed. Genre ids differ between the two, so the genre is reset. */
export const changeType = (state: ViewState, type: MediaType): ViewState =>
    type === state.type ? state : { ...state, type, genre: null };

/** Another service starts from its defaults; "see all" and the search are left. */
export const changeTab = (state: ViewState, tab: string): ViewState =>
    ({ type: state.type, tab, sort: DEFAULT_SORT, genre: null });

export const changeSort = (state: ViewState, sort: CatalogSort): ViewState => ({ ...state, sort });
export const changeGenre = (state: ViewState, genre: number | null): ViewState => ({ ...state, genre });
/** A search keeps the media type: switching it shows the other type's matches. */
export const changeQuery = (state: ViewState, query: string): ViewState => ({ ...state, query: query.trim() || undefined });
export const openRow = (state: ViewState, rowId: string): ViewState => ({ ...state, rowId });

/** A genre that the media type does not have anymore falls back to "all genres". */
export const validGenre = (genre: number | null, genres: GenreInfo[] | undefined): number | null =>
    genre !== null && genres?.some(g => g.id === genre) ? genre : null;

/** A row restricted to the other media type has nothing to show. */
export const rowsOfType = (rows: RowInfo[], type: MediaType): RowInfo[] =>
    rows.filter(r => r.mediaType === 'all' || r.mediaType === type);

/** "À la une": the Netflix Top 10, then what is new on every service. */
export const featuredRows = (rows: RowInfo[], type: MediaType): RowInfo[] =>
    rowsOfType(rows, type).filter(r => r.kind === 'top10' || r.kind === 'new');

export const serviceRows = (rows: RowInfo[], type: MediaType, providerId: number): RowInfo[] =>
    rowsOfType(rows, type).filter(r => r.providerId === providerId);

/**
 * Pages are loaded one after the other and popularity shifts between them, so a title can come
 * twice: the first occurrence wins.
 */
export function flattenPages(pages: { items: DiscoverItem[] }[]): DiscoverItem[] {
    const seen = new Set<string>();
    const items: DiscoverItem[] = [];
    for (const page of pages) {
        for (const item of page.items) {
            const key = itemKey(item);
            if (seen.has(key)) continue;
            seen.add(key);
            items.push(item);
        }
    }

    return items;
}

/** Next page number for an infinite query, or undefined at the end. */
export const nextPage = (last: { page: number, totalPages: number }): number | undefined =>
    last.page < last.totalPages ? last.page + 1 : undefined;
