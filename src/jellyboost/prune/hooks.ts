import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

import { pruneApi } from './client';

export const QUERY_KEY = 'JellyboostPrune';
const FIVE_MINUTES = 5 * 60 * 1000;

/** The notices this user can see: shared by the home row, the cards and the details page. */
export const useLeavingNotices = () => {
    const userId = useApi().user?.Id;
    return useQuery({
        queryKey: [ QUERY_KEY, userId, 'notices' ],
        queryFn: () => pruneApi.notices(),
        enabled: !!userId,
        staleTime: FIVE_MINUTES
    });
};

export const useKeepNotice = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => pruneApi.keep(id),
        onSettled: () => queryClient.invalidateQueries({ queryKey: [ QUERY_KEY ] })
    });
};

export const useUndoKeep = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => pruneApi.undoKeep(id),
        onSettled: () => queryClient.invalidateQueries({ queryKey: [ QUERY_KEY ] })
    });
};

/** The dry run. Not polled: it reads the whole library; refetch on demand. */
export const usePrunePreview = () => useQuery({
    queryKey: [ QUERY_KEY, 'preview' ],
    queryFn: () => pruneApi.preview(),
    staleTime: 60_000,
    placeholderData: keepPreviousData
});

export const usePruneLog = () => useQuery({
    queryKey: [ QUERY_KEY, 'log' ],
    queryFn: () => pruneApi.log(),
    staleTime: 30_000
});

export const useRunPrune = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (confirm: boolean) => pruneApi.run(confirm),
        onSettled: () => queryClient.invalidateQueries({ queryKey: [ QUERY_KEY ] })
    });
};
