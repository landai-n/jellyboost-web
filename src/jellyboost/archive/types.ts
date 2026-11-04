// Shapes of the archive admin API (server: Jellyboost.Archive/Api/ArchiveDtos.cs), as serialized by the server (camelCase).

export type FileTierState = 'STS' | 'ARCHIVING' | 'LTS_DRAINING' | 'LTS' | 'RESTORING' | 'STS_DRAINING';
export type TierSummary = 'STS' | 'LTS' | 'MIXED' | 'MOVING';
export type JobState = 'queued' | 'running' | 'paused' | 'done' | 'cancelled' | 'failed';
export type JobKind = 'archive' | 'restore';
export type Resolution = 'keep-source' | 'keep-destination';

export const JOB_STATES: readonly JobState[] = [ 'queued', 'running', 'paused', 'done', 'cancelled', 'failed' ];
export const FILE_STATES: readonly FileTierState[] = [ 'STS', 'ARCHIVING', 'LTS_DRAINING', 'LTS', 'RESTORING', 'STS_DRAINING' ];

export interface ArchiveVolume {
    path: string
    /** Every folder on this disk (library folders sharing one disk come as one volume); missing on older servers. */
    paths?: string[]
    totalBytes: number
    freeBytes: number
}

export interface ArchiveJob {
    id: string
    requestId: string
    kind: string
    fileId: string
    itemId: string
    title: string
    /** manual, policy, favorite, prefetch or playback */
    origin: string
    priority: number
    state: string
    bytesDone: number
    bytesTotal: number
    attempts: number
    lastError: string | null
    conflict: boolean
    resolution: string | null
    createdAt: string
    startedAt: string | null
    finishedAt: string | null
    nextAttemptAt: string | null
    /** Why a queued job waits without having failed: lts-space (archive disk full) or sts-space (library disk full). */
    deferReason?: string | null
}

export interface ArchiveJobPage {
    items: ArchiveJob[]
    totalRecordCount: number
    startIndex: number
}

export interface ArchiveStatus {
    enabled: boolean
    sts: ArchiveVolume[]
    lts: ArchiveVolume | null
    fileStates: Record<string, number>
    jobStates: Record<string, number>
    currentJob: ArchiveJob | null
    throttled: boolean
    ltsAwake: boolean
    pendingLtsDeletes: number
    activeReaders: number
    /** Archive jobs wait for room and the archive disk still has less than they need. */
    ltsFull?: boolean
    /** Archive jobs deferred because the archive disk is full (absent when none). */
    waitingForSpace?: ArchiveWaitingForSpace | null
}

export interface ArchiveWaitingForSpace {
    jobs: number
    bytesNeeded: number
    /** Free on the archive disk beyond the safety margin; null when unknown. */
    freeBytes: number | null
}

export interface ArchiveRequestResult {
    itemId: string
    kind: string
    files: number
    queued: number
    merged: number
    alreadyDone: number
    cancelled: number
    jobs: ArchiveJob[]
}

export interface ArchiveFileTier {
    fileId: string
    itemId: string
    title: string
    tier: string
    servedFromLts: boolean
    bytes: number
    stsPath: string | null
    ltsPath: string | null
    movedAt: string | null
    lastAccess: string | null
}

export interface ArchiveItemTier {
    itemId: string
    summary: string
    files: ArchiveFileTier[]
}

/** The `jellyboost-archive` named configuration (PascalCase, like the XML-backed settings). */
export interface ArchiveConfiguration {
    Enabled: boolean
    LtsRoot: string
    ThrottleWhileStreamingMBps: number
    StsFreeSpaceMarginGB: number
    LtsDeleteWindowStartHour: number
    LtsDeleteWindowEndHour: number
    PrewarmMB: number
    /** The nightly policy archives idle titles by itself. Off by default. */
    PolicyEnabled: boolean
    PolicyMinAgeDays: number
    PolicyUnplayedDays: number
    PolicyMode: PolicyMode
    PolicyTargetFreePercent: number
}

export type PolicyMode = 'all' | 'untilFree';

/** A movie or a season the policy looked at. */
export interface PolicyItem {
    /** movie or season */
    kind: string
    itemId: string
    seriesId: string | null
    title: string
    /** Files that would move; 0 for an excluded title. */
    files: number
    /** Size of those files; 0 for an excluded title. */
    bytes: number
    /** When it was added (a season: its newest episode). */
    addedAt: string
    /** The latest play by anyone. */
    lastPlayedAt: string | null
    /** The latest read from the archive, or restore. */
    lastAccessAt: string | null
    /**
     * Candidates: never-played or idle. Left alone: moving or job-active (already being handled), favorite, favorite-season,
     * favorite-series, in-progress, next-up, request (somebody's watchlist), too-new, recently-played, recently-accessed
     * (read from or restored from the archive), free-space-ok or free-space-unknown (until-free mode), lts-full (the archive disk has no room; detail is "bytes needed/bytes available") or lts-space-unknown.
     */
    reason: string
    /** Days since the last activity, or the requesting user, depending on the reason. */
    detail: string | null
}

export interface PolicyPreview {
    enabled: boolean
    minAgeDays: number
    unplayedDays: number
    mode: PolicyMode
    targetFreePercent: number
    candidates: PolicyItem[]
    totalBytes: number
    /** Only filled when asked for (at most 1000). */
    excluded: PolicyItem[]
    excludedCount: number
    alreadyArchived: number
}

export interface PolicyRunResult {
    items: number
    jobsQueued: number
    totalBytes: number
    candidates: PolicyItem[]
}
