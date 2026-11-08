import { ServerConnections } from 'lib/jellyfin-apiclient';

import { createDiscoverApi } from './api';
import { posterUrl } from './poster';
import type { DiscoverItem } from './types';

/** The Discover API bound to the signed-in server connection. */
export const discoverApi = createDiscoverApi(() => ServerConnections.getCurrentApi());

/** The poster of a Discover title, from the signed-in server when the title is in the library (see {@link posterUrl}). */
export const discoverPoster = (item: Pick<DiscoverItem, 'jellyfinId' | 'posterImageTag' | 'posterPath'>): string | undefined =>
    posterUrl(item, (itemId, tag, maxWidth) =>
        ServerConnections.currentApiClient()?.getScaledImageUrl(itemId, { type: 'Primary', tag, maxWidth, quality: 90 }));
