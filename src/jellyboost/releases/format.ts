import type { ReleasesItem, ReleasesTier, ReleasesWalk, TierLadder } from './types';

/** Item types that have media files of their own (the server answers 404 for the others). */
export const SUPPORTED_TYPES: readonly string[] = [ 'Movie', 'Episode', 'Season', 'Series' ];

export const isSupportedType = (type: string | null | undefined): boolean => !!type && SUPPORTED_TYPES.includes(type);

/** How often the tiers are refreshed while a search runs. */
export const ACTIVE_POLL_MS = 3000;

/** Whether a search is getting its files ready (it starts by itself afterwards). */
export const isPreparing = (item: ReleasesItem | undefined): boolean => !!item?.preparing;

/** 0 stops polling: when nothing runs, nothing changes by itself. */
export function pollInterval(item: ReleasesItem | undefined): number {
    return item && (item.summary.activeWalks > 0 || isPreparing(item)) ? ACTIVE_POLL_MS : 0;
}

/** Whether the panel has anything to say; otherwise it is not shown at all. A search that is getting ready always has. */
export const hasTiers = (item: ReleasesItem | undefined): item is ReleasesItem =>
    !!item && item.fileCount > 0 && (isPreparing(item) || (item.source !== 'none' && item.items.length > 0));

/** True when every title with a known dub status has no French dub: the French-audio tiers are out of reach. */
export function noFrenchDub(item: ReleasesItem): boolean {
    return item.ladder === 'standard' && item.items.length > 0 && item.items.every(i => i.dubStatus === 'none');
}

/**
 * The tier whose requirements an effective tier stands for. Without a French dub the standard tiers 3 to 5
 * count as 1 to 3 (arr-releases `effective`), so effective 1 to 3 describe tiers 3 to 5.
 */
export function describedTier(ladder: TierLadder, effective: number, dubNone: boolean): number {
    return ladder === 'standard' && dubNone && effective >= 1 && effective <= 3 ? effective + 2 : effective;
}

/** Localisation key of a tier's requirements ("original audio, English subtitles"). */
export function tierDescriptionKey(ladder: TierLadder, effective: number, dubNone: boolean): string {
    const tier = Math.min(Math.max(describedTier(ladder, effective, dubNone), 1), 6);
    return `JellyboostReleases${ladder === 'french' ? 'French' : 'Standard'}Tier${tier}`;
}

/** "T4", or the localisation key `JellyboostReleasesBelowFloor` for tier 6 and above. */
export const tierName = (tier: number): string => (tier >= 6 ? 'JellyboostReleasesBelowFloor' : `T${tier}`);

/** The tier a single title has, to show on its own; null for folders or an unknown tier. */
export function singleTier(item: ReleasesItem): ReleasesTier | null {
    return item.items.length === 1 && item.items[0].effectiveTier != null ? item.items[0] : null;
}

export type WalkLine =
    | { key: 'JellyboostReleasesWalkQueued' | 'JellyboostReleasesWalkSearching' | 'JellyboostReleasesWalkVerifying' | 'JellyboostReleasesWalkImporting' | 'JellyboostReleasesWalkCancelled' | 'JellyboostReleasesWalkFailed' | 'JellyboostReleasesWalkNothing' | 'JellyboostReleasesWalkUpgraded', args: [] }
    | { key: 'JellyboostReleasesWalkDownloading', args: [ number ] };

/** What a walk is doing, as a localisation key. */
export function walkLine(walk: ReleasesWalk): WalkLine {
    switch (walk.status) {
        case 'queued': return { key: 'JellyboostReleasesWalkQueued', args: [] };
        case 'searching': return { key: 'JellyboostReleasesWalkSearching', args: [] };
        case 'downloading': return { key: 'JellyboostReleasesWalkDownloading', args: [ Math.round(walk.progress ?? 0) ] };
        case 'verifying': return { key: 'JellyboostReleasesWalkVerifying', args: [] };
        case 'importing': return { key: 'JellyboostReleasesWalkImporting', args: [] };
        case 'done':
        case 'exhausted':
            return walk.startTier != null && walk.currentTier != null && walk.currentTier < walk.startTier ?
                { key: 'JellyboostReleasesWalkUpgraded', args: [] } :
                { key: 'JellyboostReleasesWalkNothing', args: [] };
        case 'cancelled': return { key: 'JellyboostReleasesWalkCancelled', args: [] };
        default: return { key: 'JellyboostReleasesWalkFailed', args: [] };
    }
}

/** The walk to show: the active one with the least progress (the one still to wait for), else the latest of the first title. */
export function shownWalk(item: ReleasesItem): ReleasesWalk | null {
    const walks = item.items.map(i => i.walk).filter((w): w is ReleasesWalk => !!w);
    const active = walks.filter(w => w.active).sort((a, b) => (a.progress ?? 0) - (b.progress ?? 0));
    return active[0] ?? walks[0] ?? null;
}

/** Download progress 0..100 of the running searches, or null when none is downloading. */
export function downloadProgress(item: ReleasesItem): number | null {
    const downloading = item.items.map(i => i.walk).filter(w => w?.active && w.status === 'downloading');
    if (!downloading.length) return null;
    return Math.round(downloading.reduce((sum, w) => sum + (w?.progress ?? 0), 0) / downloading.length);
}
