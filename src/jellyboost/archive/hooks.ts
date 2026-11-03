import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { archiveApi } from './client';
import type { Resolution } from './types';

export const QUERY_KEY = 'JellyboostArchive';

/** The server has no push for the archive state yet: the dashboard polls. */
export const POLL_MS = 5000;

export const useArchiveStatus = () => useQuery({
    queryKey: [ QUERY_KEY, 'status' ],
    queryFn: () => archiveApi.status(),
    refetchInterval: POLL_MS,
    // polling pauses with the tab: nobody looks at it
    refetchIntervalInBackground: false
});

export const useArchiveJobs = (state: string | null, startIndex: number, limit: number, enabled = true) => useQuery({
    queryKey: [ QUERY_KEY, 'jobs', state, startIndex, limit ],
    queryFn: () => archiveApi.jobs(state, startIndex, limit),
    enabled,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
    placeholderData: keepPreviousData
});

export const useItemTier = (itemId: string | null) => useQuery({
    queryKey: [ QUERY_KEY, 'tier', itemId ],
    queryFn: () => archiveApi.tier(itemId!),
    enabled: !!itemId,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false
});

export const useCancelJob = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => archiveApi.cancelJob(id),
        onSettled: () => queryClient.invalidateQueries({ queryKey: [ QUERY_KEY ] })
    });
};

/** Dry run or real run of the Archiverr migration. A real run changes the inventory: everything is refetched. */
export const useArchiverrMigration = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (dryRun: boolean) => archiveApi.migrateArchiverr(dryRun),
        onSuccess: (report) => report.dryRun ? undefined : queryClient.invalidateQueries({ queryKey: [ QUERY_KEY ] })
    });
};

export interface MoveRequest {
    itemId: string
    kind: 'archive' | 'restore'
    resolution?: Resolution
}

/** Queues an archive or a restore (re-POSTed with a resolution to settle a conflict). */
export const useMoveItem = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ itemId, kind, resolution }: MoveRequest) =>
            kind === 'archive' ? archiveApi.archive(itemId, resolution) : archiveApi.restore(itemId, resolution),
        onSettled: () => queryClient.invalidateQueries({ queryKey: [ QUERY_KEY ] })
    });
};
