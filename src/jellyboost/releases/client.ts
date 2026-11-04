import { ServerConnections } from 'lib/jellyfin-apiclient';

import { createReleasesApi } from './api';

/** The releases API bound to the signed-in server connection. */
export const releasesApi = createReleasesApi(() => ServerConnections.getCurrentApi());
