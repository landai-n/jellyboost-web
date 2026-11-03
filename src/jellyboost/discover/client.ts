import { ServerConnections } from 'lib/jellyfin-apiclient';

import { createDiscoverApi } from './api';

/** The Discover API bound to the signed-in server connection. */
export const discoverApi = createDiscoverApi(() => ServerConnections.getCurrentApi());
