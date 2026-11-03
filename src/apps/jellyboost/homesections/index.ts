import type { ApiClient } from 'jellyfin-apiclient';
import type { FC } from 'react';

import { queryClient } from 'utils/query/queryClient';

import { discoverApi } from 'jellyboost/discover/client';
import { QUERY_KEY } from 'jellyboost/discover/hooks';
import type { RowsResponse } from 'jellyboost/discover/types';

import { renderInLegacyView } from '../renderReact';
import { RecommendedHomeRow, ServicesHomeRow } from './HomeRows';

export {
    JELLYBOOST_DISCOVER_SECTION,
    JELLYBOOST_RECOMMENDED_SECTION,
    withJellyboostSections
} from 'jellyboost/discover/homeSections';

const FIVE_MINUTES = 5 * 60 * 1000;

/**
 * The Discover settings for the home page (which rows, where). Never rejects: when the Discover API
 * is not there or fails, the home page is simply left as it is.
 */
export async function loadJellyboostHome(apiClient: ApiClient): Promise<RowsResponse['home'] | null> {
    try {
        const rows = await queryClient.fetchQuery({
            queryKey: [ QUERY_KEY, apiClient.getCurrentUserId(), 'rows' ],
            queryFn: () => discoverApi.rows(),
            staleTime: FIVE_MINUTES
        });
        return rows.home;
    } catch (err) {
        console.warn('[Jellyboost] discover home rows unavailable', err);
        return null;
    }
}

const mounted = new Map<HTMLElement, () => void>();

function mount(elem: HTMLElement, Component: FC<object>) {
    mounted.get(elem)?.();
    mounted.set(elem, renderInLegacyView(Component, {}, elem));
}

/** "Discover" (service tiles). Like `loadNextUp`, it fills the section element it is given. */
export function loadJellyboostDiscover(elem: HTMLElement) {
    mount(elem, ServicesHomeRow);
}

/** "Recommended for you" (titles of the library). */
export function loadJellyboostRecommended(elem: HTMLElement) {
    mount(elem, RecommendedHomeRow);
}

/** Unmounts the rows inside `container` before the home page empties it. */
export function destroyJellyboostSections(container: HTMLElement) {
    for (const [ elem, unmount ] of mounted) {
        if (container.contains(elem) || !elem.isConnected) {
            unmount();
            mounted.delete(elem);
        }
    }
}
