import { ReleasesApiError, type ReleasesApi } from './api';
import type { ReleasesRevertResult } from './types';

// "Out of sync" in the player menu: anyone watching can say that a subtitle or a dub Jellyboost added does not line up.
// The server puts back the file as it was and blocks that subtitle or release for the title.

/** The parts of the playing item the menu looks at. */
export interface PlayingItem {
    Id?: string | null
    Type?: string | null
    MediaType?: string | null
}

/** Only a movie or an episode has one file that Jellyboost may have added a language to. */
export function canReportOutOfSync(item: PlayingItem | null | undefined): boolean {
    return !!item?.Id && item.MediaType === 'Video' && (item.Type === 'Movie' || item.Type === 'Episode');
}

/** The string key (and argument) of the toast shown after the report. */
export interface OutOfSyncMessage {
    key: string
    args: string[]
}

/** What to tell the person: put back, being put back, nothing to undo, or failed. */
export function outOfSyncMessage(outcome: ReleasesRevertResult | unknown): OutOfSyncMessage {
    if (outcome instanceof ReleasesApiError) {
        return { key: outcome.status === 404 ? 'JellyboostOutOfSyncNothing' : 'JellyboostOutOfSyncFailed', args: [] };
    }
    const reverted = (outcome as ReleasesRevertResult | undefined)?.reverted;
    if (!Array.isArray(reverted)) return { key: 'JellyboostOutOfSyncFailed', args: [] };
    if (reverted.some(r => r.status === 'reverting')) return { key: 'JellyboostOutOfSyncReverting', args: [] };
    if (reverted.some(r => r.status === 'reverted' || r.status === 'dry-run')) return { key: 'JellyboostOutOfSyncReverted', args: [] };
    return { key: 'JellyboostOutOfSyncNothing', args: [] };
}

/** Reports the playing item as out of sync; never throws. */
export async function reportOutOfSync(api: Pick<ReleasesApi, 'outOfSync'>, itemId: string): Promise<OutOfSyncMessage> {
    try {
        return outOfSyncMessage(await api.outOfSync(itemId));
    } catch (e) {
        return outOfSyncMessage(e);
    }
}
