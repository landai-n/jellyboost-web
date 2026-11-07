// Shapes of the "better version" API (server: Jellyboost.Releases/Api/ReleasesDtos.cs), as serialized by the server (camelCase).

/** Where the tiers come from: jellyboost-grab now, an earlier record, worked out from the file's tracks, or nothing known. The panel treats them all alike. */
export type ReleasesSource = 'live' | 'snapshot' | 'measured' | 'none';

export interface ReleasesWalk {
    id: number
    /** queued, downloading, verifying or importing */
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
    /** movie or series */
    kind: string
    title?: string | null
    /** 1 (best) to 6 (below the floor); null: unknown */
    tier?: number | null
    /** The tier relative to what exists (the same as `tier` for a file jellyboost-grab reports). */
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
    /** restoring or waiting-for-grab: both show as "getting ready" */
    phase: string
    files: number
    filesReady: number
}

export interface ReleasesItem {
    itemId: string
    fileCount: number
    archivedCount: number
    source: ReleasesSource
    /** standard, or the dub language the title is in: french, else its ISO 639-1 code. */
    ladder: string
    /** The dub language the title is in (ISO 639-1); null on the standard ladder. Older servers leave it out. */
    ladderLanguage?: string | null
    /** jellyboost-grab's dub languages, most important first (ISO 639-1). Older servers leave it out: French. */
    dubLanguages?: string[]
    /** jellyboost-grab's subtitle languages, most important first; the first one is required. Older servers leave it out: English, French. */
    subLanguages?: string[]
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
    /** Searches that found nothing better. */
    nothingBetter?: number
    item: ReleasesItem
}

export interface ReleasesCancelResult {
    cancelled: number
}

/** One thing "Out of sync" put back. */
export interface ReleasesReverted {
    /** The kind the player named (subs, dub), or file: the file from before the merge was put back */
    kind: 'subs' | 'dub' | string
    /** Not known any more. */
    language?: string | null
    /** reverted */
    status: string
}

export interface ReleasesRevertResult {
    reverted: ReleasesReverted[]
}

/** The server's reason codes of a failed request. */
export type ReleasesReason = 'not-configured' | 'unreachable' | 'unauthorized' | 'not-found' | 'bad-request' | 'already-best' | 'no-files' | 'nothing-to-undo';
