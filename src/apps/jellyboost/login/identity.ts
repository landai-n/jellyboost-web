import type { ApiClient } from 'jellyfin-apiclient';

import globalize from 'lib/globalize';

/** The login page's identity block: the server's name and version (Jellyboost Design System, login.html). */
export function fillLoginIdentity(view: HTMLElement, apiClient: ApiClient) {
    apiClient.getPublicSystemInfo().then(info => {
        const name = view.querySelector('.jbLogin-serverName');
        const version = view.querySelector('.jbLogin-version');
        if (name) name.textContent = info.ServerName ?? '';
        if (version) version.textContent = info.Version ? `${globalize.translate('LabelVersion')} ${info.Version}` : '';
    }).catch(() => { /* the block stays empty, the form still works */ });
}
