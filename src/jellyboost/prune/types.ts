/** A title announced as "Leaving Jellyboost soon", or what became of it. Mirrors `JellyboostPruneNotice`. */
export interface PruneNotice {
    id: string
    kind: 'movie' | 'season'
    /** The movie or the season. */
    itemId: string
    seriesId: string | null
    title: string
    /** Seasons only: the series and the season number, for words people understand. */
    seriesName: string | null
    seasonNumber: number | null
    bytes: number
    announcedAt: string
    pruneAt: string
    /** Rounded up: 0 = today, 1 = tomorrow. */
    daysLeft: number
    state: 'pending' | 'kept' | 'pruned' | 'cancelled-by-system'
    canKeep: boolean
    resolvedAt: string | null
    /** Administrator views only. */
    resolvedByName: string | null
    reason: string | null
    note: string | null
    freedBytes: number
    replacesNoticeId: string | null
    /** The calling person may keep this title forever (and it is not yet). */
    canKeepForever: boolean
    /** Kept forever (a season: or its series). */
    keptForever: boolean
}

/** Where a title stands with "Keep forever". Mirrors `JellyboostPruneKeepForeverState`. */
export interface PruneKeepForeverState {
    /** The movie, the series or the season the flag lives on (an episode resolves to its season). */
    itemId: string
    kind: 'movie' | 'series' | 'season'
    /** Whether automatic pruning is switched on at all. */
    enabled: boolean
    kept: boolean
    /** Kept only through its series: release the series instead. */
    inherited: boolean
    canChange: boolean
    keptByName: string | null
    keptAt: string | null
    /** After setting it: the notices that took the place of those withdrawn. */
    replacements: PruneNotice[]
}

/** One title in the batch read. Mirrors `JellyboostPruneKeepForeverFlag`. */
export interface PruneKeepForeverFlag {
    kept: boolean
    /** Kept only through its series. */
    inherited: boolean
}

/** Where many titles stand with "Keep forever" (cards and lists). Mirrors `JellyboostPruneKeepForeverStates`. */
export interface PruneKeepForeverStates {
    canChange: boolean
    /** Whether automatic pruning is switched on. */
    enabled: boolean
    /** By item id (32 hex digits); titles the person cannot see, episodes and unknown ids are absent. */
    kept: Record<string, PruneKeepForeverFlag>
}

/** One line of the administrators' list. Mirrors `JellyboostPruneKeepForeverEntry`. */
export interface PruneKeepForeverEntry {
    itemId: string
    kind: 'movie' | 'series' | 'season'
    title: string
    keptByName: string | null
    keptAt: string
    active: boolean
    removedByName: string | null
    removedAt: string | null
}

export interface PruneNotices {
    canKeep: boolean
    notices: PruneNotice[]
}

export interface PruneKeepResult {
    kept: PruneNotice
    replacements: PruneNotice[]
}

export interface PruneUnit {
    kind: 'movie' | 'season'
    itemId: string
    seriesId: string | null
    title: string
    bytes: number
    addedAt: string
    lastPlayedAt: string | null
    tier: 'sts' | 'lts' | 'mixed'
    reason: string | null
    detail: string | null
}

export interface PruneSpace {
    known: boolean
    totalBytes: number
    freeBytes: number
    freePercent: number
}

export interface PrunePreview {
    enabled: boolean
    lowPercent: number
    targetPercent: number
    noticeDays: number
    space: PruneSpace
    pendingBytes: number
    queuedDeleteBytes: number
    blocked: string | null
    active: boolean
    shortfallBytes: number
    capReached: boolean
    wouldAnnounce: PruneUnit[]
    nextInLine: PruneUnit[]
    excluded: PruneUnit[]
    pending: PruneNotice[]
}

export interface PruneRunResult {
    ran: boolean
    blocked: string | null
    announced: number
    withdrawn: number
    pruned: number
    postponed: number
    waitingForConfirmation: number
    freedBytes: number
    capReached: boolean
}

/** `config/jellyboost-prune.xml`, as `/System/Configuration/jellyboost-prune` returns it (PascalCase). */
export interface PruneConfiguration {
    Enabled: boolean
    LowFreePercent: number
    TargetFreePercent: number
    NoticeDays: number
    MinAgeDays: number
    MaxTitlesPerNight: number
    MaxGigabytesPerNight: number
}
