import confirm from 'components/confirm/confirm';
import toast from 'components/toast/toast';
import globalize from 'lib/globalize';

import { releasesApi } from './client';
import { canReportOutOfSync, reportOutOfSync, type PlayingItem } from './outOfSync';

/** The player menu's "Out of sync": asks first, reports, then says what happened. */
export async function confirmOutOfSync(item: PlayingItem | null | undefined): Promise<void> {
    if (!canReportOutOfSync(item)) return;
    try {
        await confirm({
            title: globalize.translate('JellyboostOutOfSync'),
            text: globalize.translate('JellyboostOutOfSyncConfirm'),
            confirmText: globalize.translate('JellyboostOutOfSyncButton')
        });
    } catch {
        return; // cancelled
    }
    const message = await reportOutOfSync(releasesApi, item!.Id!);
    toast(globalize.translate(message.key, ...message.args));
}
