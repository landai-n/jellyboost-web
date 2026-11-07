import { appRouter } from 'components/router/appRouter';
import { ServerConnections } from 'lib/jellyfin-apiclient';

import type { DiscoverItem } from 'jellyboost/discover/types';

/** Opens a title of the library on its Jellyfin detail page. */
export function playOnJellyfin(item: Pick<DiscoverItem, 'jellyfinId'>): void {
    if (item.jellyfinId) appRouter.showItem(item.jellyfinId, ServerConnections.currentApiClient()?.serverId());
}
