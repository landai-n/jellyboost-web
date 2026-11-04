import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ReleasesApiError } from './api';
import { releasesApi } from './client';
import { pollInterval } from './format';
import type { ReleasesItem } from './types';

export const QUERY_KEY = 'JellyboostReleases';

/** Failures that mean "this user or server has no such feature": the panel hides, nothing is retried. */
export const isUnavailable = (error: unknown): boolean => error instanceof ReleasesApiError && [ 401, 403, 404, 503 ].includes(error.status);

/** Never retries: an answer of 403 or 503 is final, and the details page must not wait for it. */
export const useReleases = (itemId: string | null | undefined) => useQuery({
    queryKey: [ QUERY_KEY, itemId ],
    queryFn: () => releasesApi.get(itemId!),
    enabled: !!itemId,
    retry: false,
    staleTime: 30_000,
    refetchInterval: query => pollInterval(query.state.data),
    refetchIntervalInBackground: false
});

/** Starts the search; the answer already holds the item, so the panel shows the new state at once. */
export const useSearchRelease = (itemId: string) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => releasesApi.search(itemId),
        onSuccess: result => queryClient.setQueryData<ReleasesItem>([ QUERY_KEY, itemId ], result.item),
        onSettled: () => queryClient.invalidateQueries({ queryKey: [ QUERY_KEY, itemId ] })
    });
};

export const useCancelRelease = (itemId: string) => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => releasesApi.cancel(itemId),
        onSettled: () => queryClient.invalidateQueries({ queryKey: [ QUERY_KEY, itemId ] })
    });
};
