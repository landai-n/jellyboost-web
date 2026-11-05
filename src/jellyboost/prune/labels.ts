import type { PruneNotice } from './types';

const REASON_KEYS: Record<string, string> = {
    'space-recovered': 'JellyboostPruneReasonSpaceRecovered',
    favorite: 'JellyboostPruneReasonFavorite',
    'favorite-series': 'JellyboostPruneReasonFavorite',
    'favorite-season': 'JellyboostPruneReasonFavorite',
    'in-progress': 'JellyboostPruneReasonInProgress',
    'next-up': 'JellyboostPruneReasonNextUp',
    request: 'JellyboostPruneReasonRequest',
    kept: 'JellyboostPruneReasonKept',
    'kept-forever': 'JellyboostPruneReasonKeptForever',
    'too-new': 'JellyboostPruneReasonTooNew',
    moving: 'JellyboostPruneReasonMoving',
    'job-active': 'JellyboostPruneReasonMoving',
    gone: 'JellyboostPruneReasonGone',
    'grab-unreachable': 'JellyboostPruneReasonGrab',
    // notes written before jellyboost-grab
    'arr-unreachable': 'JellyboostPruneReasonGrab',
    'daily-limit': 'JellyboostPruneReasonDailyLimit',
    'keep-undone': 'JellyboostPruneReasonKeepUndone',
    disabled: 'JellyboostPruneReasonDisabled'
};

/** The i18n key of a reason code from the server, or null for a code this page does not know (shown as it is). */
export const reasonKey = (code: string | null | undefined): string | null => (code ? REASON_KEYS[code] ?? null : null);

const STATE_KEYS: Record<PruneNotice['state'], string> = {
    pending: 'JellyboostPruneStatePending',
    kept: 'JellyboostPruneStateKept',
    pruned: 'JellyboostPruneStatePruned',
    'cancelled-by-system': 'JellyboostPruneStateWithdrawn'
};

export const stateKey = (state: PruneNotice['state']): string => STATE_KEYS[state] ?? STATE_KEYS.pending;

/** Why nothing is done right now, in words (null when nothing blocks). */
export const blockedKey = (blocked: string | null | undefined): string | null => {
    switch (blocked) {
        case 'scan-running': return 'JellyboostPruneBlockedScan';
        case 'library-unavailable': return 'JellyboostPruneBlockedLibrary';
        case 'space-unknown': return 'JellyboostPruneBlockedSpace';
        default: return null;
    }
};

/** The note an administrator sees on a notice that could not be deleted yet (reason codes only; free text is never shown). */
export const noteKey = (note: string | null | undefined): string | null => reasonKey(note);
