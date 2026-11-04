import { ServerConnections } from 'lib/jellyfin-apiclient';

import { createPruneApi } from './api';

/** The pruning API bound to the signed-in server connection. */
export const pruneApi = createPruneApi(() => ServerConnections.getCurrentApi());
