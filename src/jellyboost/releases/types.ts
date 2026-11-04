// Shapes of the "better version" API (server: Jellyboost.Releases/Api/ReleasesDtos.cs), as serialized by the server (camelCase).

export type TierLadder = 'standard' | 'french';

/** Where the tiers come from: arr-releases now, only the archive's record, or nothing known. */
export type ReleasesSource = 'live' | 'snapshot' | 'none';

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

export interface ReleasesItem {
    itemId: string
    fileCount: number
    archivedCount: number
    source: ReleasesSource
    ladder: TierLadder
    /** tiers better than the worst one, best first */
    betterTiers: number[]
    summary: ReleasesSummary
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

/** The server's reason codes of a failed request. */
export type ReleasesReason = 'not-configured' | 'unreachable' | 'unauthorized' | 'not-found' | 'bad-request' | 'already-best' | 'no-files';
