// Shapes of the "better version" API (server: Jellyboost.Releases/Api/ReleasesDtos.cs), as serialized by the server (camelCase).

export type TierLadder = 'standard' | 'french';

/** Where the tiers come from: arr-releases now, an earlier record, worked out from the file's tracks, or nothing known. The panel treats them all alike. */
export type ReleasesSource = 'live' | 'snapshot' | 'measured' | 'none';

export interface ReleasesWalk {
    id: number
    /** queued, searching, downloading, verifying, importing, done, exhausted, cancelled or failed */
    status: string
    active: boolean
    startTier?: number | null
    currentTier?: number | null
    attempts?: number | null
    /** 0 to 100 */
    progress?: number | null
    message?: string | null
}

export interface ReleasesTier {
    /** radarr or sonarr */
    app: string
    title?: string | null
    /** 1 (best) to 6 (below the floor); null: unknown */
    tier?: number | null
    /** The tier relative to what exists: without a French dub the French-audio tiers do not count. */
    effectiveTier?: number | null
    /** yes, none or unknown */
    dubStatus?: string | null
    fromSnapshot: boolean
    snapshotAt?: string | null
    /** Worked out from the file's own tracks. */
    measured?: boolean
    walk?: ReleasesWalk | null
}

export interface ReleasesSummary {
    known: number
    unknown: number
    worstTier?: number | null
    canImprove: boolean
    activeWalks: number
    /** files per tier, keys "1" to "6" */
    byTier: Record<string, number>
}

/** The search has been asked for and is getting its files ready; it starts by itself. */
export interface ReleasesPreparing {
    /** restoring or waiting-for-arr: both show as "getting ready" */
    phase: string
    files: number
    filesReady: number
}

export interface ReleasesItem {
    itemId: string
    fileCount: number
    archivedCount: number
    source: ReleasesSource
    ladder: TierLadder
    /** tiers better than the worst one, best first */
    betterTiers: number[]
    summary: ReleasesSummary
    /** Absent when nothing is pending. */
    preparing?: ReleasesPreparing | null
    items: ReleasesTier[]
}

export interface ReleasesSearchResult {
    started: number
    alreadyRunning: number
    item: ReleasesItem
}

export interface ReleasesCancelResult {
    cancelled: number
}

/** One thing "Out of sync" put back. */
export interface ReleasesReverted {
    /** subs: the added subtitle file was deleted; dub: the file from before the merge is being put back */
    kind: 'subs' | 'dub' | string
    /** english or french */
    language?: string | null
    /** reverted, reverting, no-backup or dry-run */
    status: string
}

export interface ReleasesRevertResult {
    reverted: ReleasesReverted[]
}

/** The server's reason codes of a failed request. */
export type ReleasesReason = 'not-configured' | 'unreachable' | 'unauthorized' | 'not-found' | 'bad-request' | 'already-best' | 'no-files' | 'nothing-to-undo';
