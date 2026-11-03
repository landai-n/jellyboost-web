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
    /** path to archiverr.db; empty = no migration */
    ArchiverrDatabasePath: string
    /** Archiverr's stub library roots */
    ArchiverrStubRoots: string[]
}
