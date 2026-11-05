import { ServerConnections } from 'lib/jellyfin-apiclient';

import { createServicesApi } from './api';

/** The services API bound to the signed-in server connection. */
export const servicesApi = createServicesApi(() => ServerConnections.getCurrentApi());
