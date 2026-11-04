import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { ArchiveApiError } from './api';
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

/** A migration run takes minutes: the status is read once, then polled while a run is in progress. */
export const MIGRATION_POLL_MS = 2000;

/**
 * State of the Archiverr migration. When a real run finishes, the inventory changed: everything is refetched.
 */
export const useArchiverrMigrationStatus = () => {
    const queryClient = useQueryClient();
    const query = useQuery({
        queryKey: [ QUERY_KEY, 'migration' ],
        queryFn: () => archiveApi.migrationStatus(),
        refetchInterval: q => q.state.data?.running ? MIGRATION_POLL_MS : false,
        refetchIntervalInBackground: false
    });

    const running = query.data?.running;
    const dryRun = query.data?.lastReport?.dryRun ?? true;
    const wasRunning = useRef(false);
    useEffect(() => {
        if (wasRunning.current && running === false && !dryRun) void queryClient.invalidateQueries({ queryKey: [ QUERY_KEY ] });
        if (running !== undefined) wasRunning.current = running;
    }, [ running, dryRun, queryClient ]);

    return query;
};

/**
 * Starts a dry run or a real run of the Archiverr migration in the background, then lets the status poll take over.
 * Resolves to true when this call started the run; false when one was already in progress (409).
 */
export const useStartArchiverrMigration = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (dryRun: boolean) => {
            try {
                await archiveApi.startArchiverrMigration(dryRun);
                return true;
            } catch (error) {
                if (error instanceof ArchiveApiError && error.status === 409) return false;
                throw error;
            }
        },
        onSettled: () => queryClient.invalidateQueries({ queryKey: [ QUERY_KEY, 'migration' ] })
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
