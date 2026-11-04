import { ServerConnections } from 'lib/jellyfin-apiclient';

import { createPruneApi } from './api';

/** The pruning API bound to the signed-in server connection. */
export const pruneApi = createPruneApi(() => ServerConnections.getCurrentApi());

/** Changes when another person signs in or the server changes: what the cached states belong to. */
export const pruneSessionKey = (): string | undefined => {
    const api = ServerConnections.getCurrentApi();
    return api ? `${api.basePath}|${api.authorizationHeader}` : undefined;
};
