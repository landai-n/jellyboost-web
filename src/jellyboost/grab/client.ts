import { ServerConnections } from 'lib/jellyfin-apiclient';

import { createGrabApi } from './api';

/** The jellyboost-grab API bound to the signed-in server connection. */
export const grabApi = createGrabApi(() => ServerConnections.getCurrentApi());
