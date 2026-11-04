import { ServerConnections } from 'lib/jellyfin-apiclient';

import { createLanguagesAdminApi } from './status';

/** The administrator's languages API bound to the signed-in server connection. */
export const languagesAdminApi = createLanguagesAdminApi(() => ServerConnections.getCurrentApi());
