// Shapes of the jellyboost-grab API, proxied by the server at Jellyboost/Grab/* (camelCase, times in ISO 8601 UTC).

export type GrabKind = 'movie' | 'series';
export type GrabDownloadState = 'queued' | 'downloading' | 'completed' | 'importing' | 'imported' | 'rejected' | 'failed' | 'removed';
export type GrabPurpose = 'missing' | 'upgrade' | 'donor';
export type GrabConnection = 'ok' | 'waiting' | 'down';
export type GrabSettingType = 'bool' | 'int' | 'float' | 'text';
export type GrabSettingGroup = 'downloads' | 'upgrades' | 'private' | 'library';

/** The order of the sections of the settings form. */
export const SETTING_GROUPS: readonly GrabSettingGroup[] = [ 'downloads', 'upgrades', 'private', 'library' ];

export interface GrabHealth {
    ok: boolean
    jellyboost: GrabConnection
    prowlarr: boolean
    deluge: boolean
    titles: number
    files: number
    downloadsActive: number
    dryRun: boolean
    degraded: string[]
    version: string
    /** The align worker's last heartbeat (dubs); null when it never started. Absent before grab 1.5.0. */
    align?: { at: number, version: string, alive: boolean } | null
}

export type GrabSettingValue = boolean | number | string;

export interface GrabSetting {
    key: string
    group: GrabSettingGroup
    type: GrabSettingType
    value: GrabSettingValue
    default: GrabSettingValue
    /** Set from the dashboard (not the default from the environment). */
    overridden: boolean
    label: string
    help: string | null
    min: number | null
    max: number | null
    unit: string | null
}

export interface GrabSettings {
    settings: GrabSetting[]
}

/** PATCH body: a value sets a key, null resets it to its default. */
export type GrabSettingsPatch = Record<string, GrabSettingValue | null>;

export interface GrabDownload {
    id: number
    titleId: number
    titleName: string
    episodeIds: number[]
    /** "S01E02", "S01 (10 episodes)" or null (movie). */
    episodes: string | null
    purpose: GrabPurpose
    /** The release name. */
    title: string
    indexer: string
    private: boolean
    state: GrabDownloadState
    /** 0-100 */
    progress: number
    size: number
    sizeLeft: number
    /** Bytes per second. */
    rate: number
    /** Seconds. */
    eta: number
    expectedTier: number
    expectedTierLabel: string
    searchId: number | null
    addedAt: string
    error: string | null
}

export interface GrabDeluge {
    connected: boolean
    maxActiveSeeding: number
    seeding: number
    queued: number
    freeGb: number
    minFreeGb: number
}

export interface GrabTorrent {
    downloadId: number
    titleId: number
    titleName: string
    episodes: string | null
    release: string
    indexer: string
    private: boolean
    state: string
    ratio: number
    seedingHours: number
    size: number
    uploaded: number
    addedAt: string
    minimumMet: boolean
    status: string
}

export interface GrabSeeding {
    /** Null when Deluge cannot be reached. */
    deluge: GrabDeluge | null
    torrents: GrabTorrent[]
}

export interface GrabWantedSeason {
    season: number
    missing: number
    upgrades: number
}

export interface GrabWanted {
    titleId: number
    kind: GrabKind
    name: string
    year: number | null
    tmdbId: number | null
    requestedBy: string | null
    source: 'request' | 'library'
    /** New episodes are taken as they air (series). */
    follow: boolean
    missing: number
    upgrades: number
    downloads: number
    nextAt: string | null
    lastAt: string | null
    lastOutcome: string | null
    seasons: GrabWantedSeason[]
}

export interface GrabTitleSummary {
    id: number
    kind: GrabKind
    tmdbId: number | null
    imdbId: string | null
    name: string
    year: number | null
    originalLanguage: string | null
    status: string | null
    releaseDate: string | null
    available: boolean
    wanted: boolean
    source: string
    addedAt: string
    requestedBy: string | null
    hasFile: boolean
    /** 1 (best) to 6 (worst; the worst file of a series). */
    tier: number
    tierLabel: string
    episodes: { total: number, aired: number, onDisk: number, wanted: number }
    searching: boolean
    downloading: boolean
    upgradeRequested: number
    /** Relative to what exists: without a French dub, T3 to T5 count as T1 to T3. Null from a grab before 1.5.5. */
    effectiveTier?: number | null
    frenchDub?: GrabFrenchDub
}

/** Whether a French dub exists: an administrator's mark wins over what the searches saw. */
export interface GrabFrenchDub {
    value: 'yes' | 'none' | 'unknown'
    mark: GrabFrenchDubMark
    seen: 'yes' | 'none' | null
}

/** `none`: no French dub exists; `exists`; null: the searches decide. */
export type GrabFrenchDubMark = 'none' | 'exists' | null;

export interface GrabEpisodeFile {
    tier: number
    tierLabel: string
    sceneName: string | null
    path: string
    size: number
}

export interface GrabEpisode {
    id: number
    season: number
    episode: number
    name: string | null
    airDate: string | null
    wanted: boolean
    file: GrabEpisodeFile | null
}

export interface GrabSeason {
    season: number
    wanted: number
    episodes: number
    aired: number
    onDisk: number
}

export interface GrabScheduleEntry {
    /** -1 for a movie. */
    season: number
    episode: number
    nextAt: string | null
    attempts: number
    lastAt: string | null
    lastOutcome: string | null
    upgradeRequestedAt: string | null
}

export type GrabTitle = Omit<GrabTitleSummary, 'episodes'> & {
    episodes: GrabEpisode[]
    seasons: GrabSeason[]
    downloads: GrabDownload[]
    schedule: GrabScheduleEntry[]
};

export interface GrabEvent {
    id: number
    at: string
    kind: string
    titleId: number | null
    episodeId: number | null
    downloadId: number | null
    data: Record<string, unknown> | null
}

/** Body of `titles/{id}/stop`: both optional. */
export interface GrabStopOptions {
    /** Also cancel the running downloads. */
    downloads?: boolean
    season?: number
}

/** Body of `titles/{id}/upgrade`: both optional. */
export interface GrabUpgradeOptions {
    season?: number
    episode?: number
}

/** Body of `titles/{id}/search`. */
export interface GrabSearchOptions {
    season?: number
    episode?: number
    download?: boolean
}

export interface GrabStopResult extends GrabTitleSummary {
    cancelledDownloads: number[]
}
