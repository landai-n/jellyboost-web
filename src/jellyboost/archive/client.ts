import { ServerConnections } from 'lib/jellyfin-apiclient';

import { createArchiveApi } from './api';

/** The archive API bound to the signed-in server connection. */
export const archiveApi = createArchiveApi(() => ServerConnections.getCurrentApi());
