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
