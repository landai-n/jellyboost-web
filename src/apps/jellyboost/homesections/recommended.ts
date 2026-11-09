import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import type { ApiClient } from 'jellyfin-apiclient';

import { renderCardsSection } from 'components/homesections/sections/cardsSection';
import { getLatestItemsHtmlFn } from 'components/homesections/sections/recentlyAdded';
import type { SectionOptions } from 'components/homesections/sections/section';
import globalize from 'lib/globalize';
import { queryClient } from 'utils/query/queryClient';

import { discoverApi } from 'jellyboost/discover/client';
import { QUERY_KEY } from 'jellyboost/discover/hooks';

const FIVE_MINUTES = 5 * 60 * 1000;

/** The library's ids of the recommended titles, best first (the cache entry of useRecommendations('all', true)). */
async function recommendedIds(apiClient: ApiClient): Promise<string[]> {
    const page = await queryClient.fetchQuery({
        queryKey: [ QUERY_KEY, apiClient.getCurrentUserId(), 'recommendations', 'all', true ],
        queryFn: () => discoverApi.recommendations('all', true),
        staleTime: FIVE_MINUTES
    });
    return page.items.map(item => item.jellyfinId).filter((id): id is string => !!id);
}

function fetchRecommended(apiClient: ApiClient) {
    return async function (): Promise<BaseItemDto[]> {
        let ids: string[];
        try {
            ids = await recommendedIds(apiClient);
        } catch (err) {
            console.warn('[Jellyboost] recommendations unavailable', err);
            return [];
        }
        if (!ids.length) return [];
        const result = await apiClient.getItems(apiClient.getCurrentUserId(), {
            Ids: ids.join(','),
            Fields: 'PrimaryImageAspectRatio,Path',
            ImageTypeLimit: 1,
            EnableImageTypes: 'Primary,Backdrop,Thumb'
        });
        const order = new Map(ids.map((id, i) => [ id, i ]));
        return (result.Items ?? []).slice().sort((a, b) => (order.get(a.Id ?? '') ?? 0) - (order.get(b.Id ?? '') ?? 0));
    };
}

/**
 * "Recommended for you" (titles of the library the user has not watched): a home card row like "Latest",
 * with its cards (posters, hover, played / favourite / keep forever buttons, context menu).
 */
export function loadRecommendedSection(elem: HTMLElement, apiClient: ApiClient, options: SectionOptions) {
    elem.classList.add('hide');
    renderCardsSection(
        elem,
        { title: globalize.translate('JellyboostForYou'), monitor: 'markplayed' },
        fetchRecommended(apiClient),
        // movies and series together: posters with their year, as in "Latest" of a movie library
        getLatestItemsHtmlFn(undefined, CollectionType.Movies, options),
        options
    );
}
