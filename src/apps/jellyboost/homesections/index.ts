import type { ApiClient } from 'jellyfin-apiclient';
import type { FC } from 'react';

import type { SectionOptions } from 'components/homesections/sections/section';
import { queryClient } from 'utils/query/queryClient';

import { discoverApi } from 'jellyboost/discover/client';
import { QUERY_KEY } from 'jellyboost/discover/hooks';
import type { JellyboostHome } from 'jellyboost/discover/homeSections';
import { pruneApi } from 'jellyboost/prune/client';
import { QUERY_KEY as PRUNE_QUERY_KEY } from 'jellyboost/prune/hooks';
import { hasLeavingRow } from 'jellyboost/prune/notices';

import { renderInLegacyView } from '../renderReact';
import { LeavingHomeRow } from '../leaving/LeavingHomeRow';
import { ServicesHomeRow } from './HomeRows';
import { loadRecommendedSection } from './recommended';

export {
    JELLYBOOST_DISCOVER_SECTION,
    JELLYBOOST_LEAVING_SECTION,
    JELLYBOOST_RECOMMENDED_SECTION,
    withJellyboostSections
} from 'jellyboost/discover/homeSections';

const FIVE_MINUTES = 5 * 60 * 1000;
const NO_DISCOVER_ROWS = { show: false, position: -1, recommendations: false };

async function discoverHome(apiClient: ApiClient): Promise<JellyboostHome | null> {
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

async function hasTitlesLeaving(apiClient: ApiClient): Promise<boolean> {
    try {
        const notices = await queryClient.fetchQuery({
            queryKey: [ PRUNE_QUERY_KEY, apiClient.getCurrentUserId(), 'notices' ],
            queryFn: () => pruneApi.notices(),
            staleTime: FIVE_MINUTES
        });
        return hasLeavingRow(notices.notices);
    } catch (err) {
        console.warn('[Jellyboost] titles leaving soon unavailable', err);
        return false;
    }
}

/**
 * What the home page needs to know about the Jellyboost rows: the Discover settings (which rows, where) and whether titles
 * the user can see are leaving soon. Never rejects: when the APIs are not there or fail, the home page is simply left as it is.
 */
export async function loadJellyboostHome(apiClient: ApiClient): Promise<JellyboostHome | null> {
    const [ home, leaving ] = await Promise.all([ discoverHome(apiClient), hasTitlesLeaving(apiClient) ]);
    if (!home && !leaving) return null;

    return { ...(home ?? NO_DISCOVER_ROWS), leaving };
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

/** "Leaving Jellyboost soon" (titles about to be removed, with a countdown). */
export function loadJellyboostLeaving(elem: HTMLElement) {
    mount(elem, LeavingHomeRow);
}

/** "Recommended for you" (titles of the library), a card row like the stock ones. */
export function loadJellyboostRecommended(elem: HTMLElement, apiClient: ApiClient, options: SectionOptions) {
    loadRecommendedSection(elem, apiClient, options);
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
