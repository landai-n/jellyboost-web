import { keepPreviousData, useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import { useCallback, useMemo, useSyncExternalStore } from 'react';

import { useApi } from 'hooks/useApi';

import { discoverApi } from './client';
import { flattenPages, nextPage } from './catalogState';
import { liveFeed } from './liveFeed';
import { type LiveSnapshot, type LocalStatus, withLive } from './status';
import type { CatalogSort, DiscoverItem, ItemStatus, MediaType } from './types';

export const QUERY_KEY = 'JellyboostDiscover';
const FIVE_MINUTES = 5 * 60 * 1000;

/** Everything is per user: recommendations and permissions differ between users. */
const useUserKey = () => useApi().user?.Id;

export const useDiscoverRows = () => {
    const userId = useUserKey();
    return useQuery({
        queryKey: [ QUERY_KEY, userId, 'rows' ],
        queryFn: () => discoverApi.rows(),
        enabled: !!userId,
        staleTime: FIVE_MINUTES
    });
};

const rowPageQuery = (userId: string | undefined, rowId: string, type: MediaType | null) => ({
    queryKey: [ QUERY_KEY, userId, 'row', rowId, type ],
    queryFn: () => discoverApi.row(rowId, 1, type),
    enabled: !!userId,
    staleTime: FIVE_MINUTES
});

export const useRowPage = (rowId: string, type: MediaType | null) => useQuery(rowPageQuery(useUserKey(), rowId, type));

/** The first page of several rows at once: whether every one has answered (with titles, none, or an error). */
export const useRowPagesSettled = (rowIds: string[], type: MediaType | null): boolean => {
    const userId = useUserKey();
    return useQueries({
        queries: rowIds.map(id => rowPageQuery(userId, id, type)),
        combine: results => results.every(r => !r.isPending)
    });
};

/** All pages of a row, for its "see all" grid. */
export const useRowPages = (rowId: string, type: MediaType) => {
    const userId = useUserKey();
    return useInfiniteQuery({
        queryKey: [ QUERY_KEY, userId, 'row-pages', rowId, type ],
        queryFn: ({ pageParam }) => discoverApi.row(rowId, pageParam, type),
        initialPageParam: 1,
        getNextPageParam: nextPage,
        enabled: !!userId,
        staleTime: FIVE_MINUTES
    });
};

export const useRecommendations = (type: MediaType | 'all', owned: boolean, enabled = true) => {
    const userId = useUserKey();
    return useQuery({
        queryKey: [ QUERY_KEY, userId, 'recommendations', type, owned ],
        queryFn: () => discoverApi.recommendations(type, owned),
        enabled: !!userId && enabled,
        staleTime: FIVE_MINUTES
    });
};

export const useGenres = (type: MediaType) => {
    const userId = useUserKey();
    return useQuery({
        queryKey: [ QUERY_KEY, userId, 'genres', type ],
        queryFn: () => discoverApi.genres(type),
        enabled: !!userId,
        staleTime: Infinity
    });
};

export interface CatalogFilters {
    type: MediaType
    sort: CatalogSort
    genre: number | null
}

/** The whole catalogue of a service, loaded page by page. */
export const useCatalog = (providerId: number, { type, sort, genre }: CatalogFilters) => {
    const userId = useUserKey();
    return useInfiniteQuery({
        queryKey: [ QUERY_KEY, userId, 'catalog', providerId, type, sort, genre ],
        queryFn: ({ pageParam }) => discoverApi.catalog(providerId, { type, sort, genre, page: pageParam }),
        initialPageParam: 1,
        getNextPageParam: nextPage,
        enabled: !!userId,
        staleTime: FIVE_MINUTES,
        placeholderData: keepPreviousData,
        select: data => ({ ...data, items: flattenPages(data.pages) })
    });
};

/** Search results, page by page; nothing is asked for an empty text. */
export const useSearch = (query: string, type: MediaType) => {
    const userId = useUserKey();
    return useInfiniteQuery({
        queryKey: [ QUERY_KEY, userId, 'search', type, query ],
        queryFn: ({ pageParam }) => discoverApi.search(query, type, pageParam),
        initialPageParam: 1,
        getNextPageParam: nextPage,
        enabled: !!userId && !!query,
        staleTime: FIVE_MINUTES,
        placeholderData: keepPreviousData,
        select: data => ({ ...data, items: flattenPages(data.pages) })
    });
};

export const useDetails = (type: MediaType, tmdbId: number) => {
    const userId = useUserKey();
    return useQuery({
        queryKey: [ QUERY_KEY, userId, 'details', type, tmdbId ],
        queryFn: () => discoverApi.details(type, tmdbId),
        enabled: !!userId
    });
};

export interface LiveState {
    snapshot: LiveSnapshot | null
    local: Map<string, LocalStatus>
    /** An item with the latest status, download and request laid over it. */
    apply: (item: DiscoverItem) => DiscoverItem
    noteStatus: (key: string, status: ItemStatus) => void
    refresh: () => Promise<void>
}

/** Subscribes the component to the live feed (starting it for the first one on screen). */
export const useLive = (): LiveState => {
    const version = useSyncExternalStore(liveFeed.subscribe, liveFeed.getVersion);
    const snapshot = liveFeed.getSnapshot();
    const local = liveFeed.getLocal();
    // `version` is what changes; the snapshot and the local map are read from the feed
    const apply = useCallback(
        (item: DiscoverItem) => withLive(item, liveFeed.getSnapshot(), liveFeed.getLocal()),
        [ version ]
    );

    return useMemo(() => ({
        snapshot,
        local,
        apply,
        noteStatus: liveFeed.noteStatus,
        refresh: liveFeed.refresh
    }), [ snapshot, local, apply ]);
};
