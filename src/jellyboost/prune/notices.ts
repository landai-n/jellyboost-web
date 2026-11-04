import type { PruneKeepForeverState, PruneNotice } from './types';

const DAY = 86_400_000;

/** Whole days until `pruneAt`, rounded up with a minute of slack: 0 = today, 1 = tomorrow. */
export function daysLeft(pruneAt: string, now = Date.now()): number {
    const end = new Date(pruneAt).getTime();
    if (Number.isNaN(end)) return 0;
    return Math.max(0, Math.ceil((end - now - 60_000) / DAY));
}

/** The words of the countdown: `JellyboostLeavesToday`, `JellyboostLeavesTomorrow` or `JellyboostLeavesInDays` with the number. */
export function countdownKey(days: number): { key: string, count: number | null } {
    if (days <= 0) return { key: 'JellyboostLeavesToday', count: null };
    if (days === 1) return { key: 'JellyboostLeavesTomorrow', count: null };
    return { key: 'JellyboostLeavesInDays', count: days };
}

/** Only notices still waiting are shown to people. */
export const pending = (notices: readonly PruneNotice[] | undefined): PruneNotice[] =>
    (notices ?? []).filter(n => n.state === 'pending');

/** The home row exists only when there is something in it. */
export const hasLeavingRow = (notices: readonly PruneNotice[] | undefined): boolean => pending(notices).length > 0;

/** The row, soonest first. */
export const sortedBySoonest = (notices: readonly PruneNotice[]): PruneNotice[] =>
    [ ...notices ].sort((a, b) => new Date(a.pruneAt).getTime() - new Date(b.pruneAt).getTime() || a.title.localeCompare(b.title));

interface ItemLike {
    Id?: string | null
    Type?: string | null
    SeasonId?: string | null
    SeriesId?: string | null
}

/**
 * The notices that matter on an item's details page: a movie or a season has its own; an episode has its season's; a
 * series has those of its seasons.
 */
export function noticesForItem(item: ItemLike, notices: readonly PruneNotice[] | undefined): PruneNotice[] {
    const open = pending(notices);
    if (!item.Id) return [];
    switch (item.Type) {
        case 'Movie':
        case 'Season':
            return open.filter(n => n.itemId === item.Id);
        case 'Episode':
            return item.SeasonId ? open.filter(n => n.itemId === item.SeasonId) : [];
        case 'Series':
            return sortedBySoonest(open.filter(n => n.seriesId === item.Id));
        default:
            return [];
    }
}

/** Whether the person may press "Keep it" on this notice (the server also checks). */
export const canKeep = (notice: PruneNotice, userMayKeep: boolean): boolean =>
    userMayKeep && notice.canKeep && notice.state === 'pending';

/** What a card or a panel calls a notice: a movie by its title, a season by its series and number. */
export function displayNames(notice: PruneNotice): { title: string, seasonNumber: number | null } {
    if (notice.kind === 'season') return { title: notice.seriesName ?? notice.title, seasonNumber: notice.seasonNumber };
    return { title: notice.title, seasonNumber: null };
}

/** Whether the person may press "Keep forever" on this notice (the server also checks). */
export const canKeepForever = (notice: PruneNotice, userMayKeep: boolean): boolean =>
    userMayKeep && notice.canKeepForever && notice.state === 'pending';

/**
 * What the details page shows for "Keep forever": a `toggle` for people who may change it, a read-only `label` for
 * everybody else when the title is kept, and `hidden` when the answer is missing or there is nothing to say. Shown even
 * while pruning is off, so titles can be protected before it is switched on.
 */
export type KeepForeverView = 'hidden' | 'toggle' | 'label';

export function keepForeverView(state: Pick<PruneKeepForeverState, 'canChange' | 'kept' | 'inherited'> | undefined): KeepForeverView {
    if (!state) return 'hidden';
    // a season kept through its series is released with the series, so it only reads
    if (state.canChange && !(state.kept && state.inherited)) return 'toggle';
    return state.kept ? 'label' : 'hidden';
}
