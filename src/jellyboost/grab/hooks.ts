import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { grabApi } from './client';
import type { GrabDubMark, GrabLadderPreviewRequest, GrabSearchOptions, GrabSettings, GrabSettingsPatch, GrabStopOptions, GrabUpgradeOptions } from './types';

export const QUERY_KEY = 'JellyboostGrab';

/** Grab has no push: the dashboard polls, and stops while the tab is hidden. */
export const POLL_MS = 10_000;

const polled = { refetchInterval: POLL_MS, refetchIntervalInBackground: false } as const;

export const useGrabHealth = () => useQuery({
    queryKey: [ QUERY_KEY, 'health' ],
    queryFn: () => grabApi.health(),
    ...polled
});

/** Active downloads, or all of them (with the recent finished ones). */
export const useGrabDownloads = (includeFinished: boolean) => useQuery({
    queryKey: [ QUERY_KEY, 'downloads', includeFinished ? 'all' : 'active' ],
    queryFn: () => grabApi.downloads(includeFinished ? 'all' : 'active'),
    placeholderData: keepPreviousData,
    ...polled
});

export const useGrabSeeding = () => useQuery({
    queryKey: [ QUERY_KEY, 'seeding' ],
    queryFn: () => grabApi.seeding(),
    ...polled
});

export const useGrabWanted = () => useQuery({
    queryKey: [ QUERY_KEY, 'wanted' ],
    queryFn: () => grabApi.wanted(),
    ...polled
});

/** Every title: the Upgrades view and the names of the events come from it. */
export const useGrabTitles = () => useQuery({
    queryKey: [ QUERY_KEY, 'titles' ],
    queryFn: () => grabApi.titles(),
    ...polled
});

/** One title with its episodes and seasons; loaded when a row is expanded. */
export const useGrabTitle = (titleId: number, enabled: boolean) => useQuery({
    queryKey: [ QUERY_KEY, 'title', titleId ],
    queryFn: () => grabApi.title(titleId),
    enabled
});

/** The server does not say which end `limit` keeps without `after`: ask for more than shown and sort. */
export const EVENTS_FETCH = 100;

export const useGrabEvents = () => useQuery({
    queryKey: [ QUERY_KEY, 'events' ],
    queryFn: () => grabApi.latestEvents(EVENTS_FETCH),
    ...polled
});

export const useGrabSettings = () => useQuery({
    queryKey: [ QUERY_KEY, 'settings' ],
    queryFn: () => grabApi.settings()
});

/** Saves the changed keys; the answer is the whole new list. */
export const useSaveGrabSettings = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (patch: GrabSettingsPatch) => grabApi.saveSettings(patch),
        onSuccess: (data: GrabSettings) => {
            queryClient.setQueryData([ QUERY_KEY, 'settings' ], data);
            // the health line shows nothing of the settings, but a dry run switch changes what the downloads do
            return queryClient.invalidateQueries({ queryKey: [ QUERY_KEY ], predicate: q => q.queryKey[1] !== 'settings' });
        }
    });
};

export interface CancelDownloadRequest {
    id: number
    blocklist: boolean
}

/** Everything on the page can change with an action: refetch all of it. */
const useInvalidate = () => {
    const queryClient = useQueryClient();
    return () => queryClient.invalidateQueries({ queryKey: [ QUERY_KEY ] });
};

export const useCancelDownload = () => {
    const invalidate = useInvalidate();
    return useMutation({
        mutationFn: ({ id, blocklist }: CancelDownloadRequest) => grabApi.cancelDownload(id, blocklist),
        onSettled: invalidate
    });
};

export const useStopSeeding = () => {
    const invalidate = useInvalidate();
    return useMutation({
        mutationFn: (downloadId: number) => grabApi.stopSeeding(downloadId),
        onSettled: invalidate
    });
};

export interface StopTitleRequest extends GrabStopOptions {
    id: number
}

export const useStopTitle = () => {
    const invalidate = useInvalidate();
    return useMutation({
        mutationFn: ({ id, ...options }: StopTitleRequest) => grabApi.stopTitle(id, options),
        onSettled: invalidate
    });
};

export interface UpgradeTitleRequest extends GrabUpgradeOptions {
    id: number
}

export const useUpgradeTitle = () => {
    const invalidate = useInvalidate();
    return useMutation({
        mutationFn: ({ id, ...options }: UpgradeTitleRequest) => grabApi.upgradeTitle(id, options),
        onSettled: invalidate
    });
};

export interface MarkDubRequest {
    id: number
    language: string
    mark: GrabDubMark
}

export const useMarkDub = () => {
    const invalidate = useInvalidate();
    return useMutation({
        mutationFn: ({ id, language, mark }: MarkDubRequest) => grabApi.markDub(id, language, mark),
        onSettled: invalidate
    });
};

/** Nothing is saved: the answer only says what the lists would change. */
export const usePreviewLadder = () => useMutation({
    mutationFn: (lists: GrabLadderPreviewRequest) => grabApi.previewLadder(lists)
});

export const useCancelUpgrade = () => {
    const invalidate = useInvalidate();
    return useMutation({
        mutationFn: (titleId: number) => grabApi.cancelUpgrade(titleId),
        onSettled: invalidate
    });
};

export interface SearchTitleRequest extends GrabSearchOptions {
    id: number
}

export const useSearchTitle = () => {
    const invalidate = useInvalidate();
    return useMutation({
        mutationFn: ({ id, ...options }: SearchTitleRequest) => grabApi.searchTitle(id, options),
        onSettled: invalidate
    });
};
