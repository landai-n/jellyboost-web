/**
 * DTOs of the Jellyboost Discover API (`/Jellyboost/Discover/*`), typed from the server's `Models.cs` and
 * `ArrModels.cs`. The property names are the JSON names (camelCase) the controller serializes.
 */

export type MediaType = 'movie' | 'tv';
export type ItemStatus = 'available' | 'partial' | 'requested' | 'missing';
export type RequestState = 'unreleased' | 'searching' | 'notFound';
export type CatalogSort = 'popular' | 'recent' | 'rated';
export type RowKind = 'top10' | 'new' | 'recent' | 'popular';

/** A request that is not downloading (yet). */
export interface RequestInfo {
    state: RequestState
    requestedAt: string | null
    requestedBy: string | null
    seasons: number[]
}

/** Progress of one download (a movie file, a season pack, an episode...). */
export interface DownloadEntry {
    title: string | null
    /** downloading, paused, queued, completed, delay, warning, failed... */
    status: string
    /** 0..1 */
    progress: number
    size: number
    sizeLeft: number
    /** ISO date (UTC), only while downloading. */
    eta: string | null
    seasons: number[]
    episodes: number
}

/** Every download of a title, summed up, plus the individual downloads. */
export interface DownloadInfo extends DownloadEntry {
    entries: DownloadEntry[]
}

/** One title as sent to the web UI. */
export interface DiscoverItem {
    tmdbId: number
    mediaType: MediaType
    title: string
    year: number | null
    posterPath: string | null
    backdropPath: string | null
    overview: string | null
    voteAverage: number | null
    popularity?: number
    /** Top 10 rank, 1-based. */
    rank: number | null
    status: ItemStatus
    /** Jellyfin item id when the title is in the library. */
    jellyfinId: string | null
    download: DownloadInfo | null
    /** Only on the "requested" list. */
    request?: RequestInfo | null
    /** On recommendations: the watched title it is recommended for. */
    because?: string | null
    /** On recommendations: `because` is a favourite rather than just watched. */
    becauseFavorite?: boolean
}

/** What the UI follows: current downloads, requests, and the status of every title that is not missing. */
export interface LiveInfo {
    downloads: DiscoverItem[]
    /** Requested titles neither downloading nor available, newest request first. */
    requests: DiscoverItem[]
    /** "available" / "partial" / "requested" -> keys ("movie:123"); absent titles are missing. */
    statuses: Partial<Record<ItemStatus, string[]>>
}

export interface RowInfo {
    id: string
    kind: RowKind
    providerId: number
    providerName: string
    mediaType: 'all' | MediaType
}

export interface ServiceInfo {
    providerId: number
    name: string
    logoPath: string | null
}

export interface HomeInfo {
    show: boolean
    /** -1 = after every home section, N = after section N. */
    position: number
    /** Show the "Recommended for you" row (titles in the library) on the home page. */
    recommendations: boolean
}

export interface GenreInfo {
    id: number
    name: string
}

export interface RowPage {
    items: DiscoverItem[]
    page: number
    totalPages: number
    /** Extra context, e.g. the Top 10 week ("2026-10-18"). */
    week: string | null
}

export interface RowsResponse {
    rows: RowInfo[]
    services: ServiceInfo[]
    home: HomeInfo
    canRequest: boolean
    /** Show the "Recommended for you" row (titles not in the library) in Discover. */
    recommendations: boolean
    region: string
}

export interface SeasonInfo {
    seasonNumber: number
    name: string | null
    episodeCount: number
    status: ItemStatus
}

export interface DetailsResponse {
    item: DiscoverItem
    tagline: string | null
    genres: string[]
    runtime: number | null
    providers: string[]
    seasons: SeasonInfo[]
}

/** Body of `POST Request` and `POST Search`. `seasons`: TV only, null or empty = all seasons. */
export interface RequestBody {
    mediaType: MediaType
    tmdbId: number
    seasons?: number[] | null
}

/** Body of `POST Test/{service}` and `POST Arr/{service}/Options` (values typed in the form, not saved yet). */
export interface TestBody {
    /** Radarr/Sonarr only. */
    url?: string
    /** Radarr/Sonarr API key, or the TMDB token. */
    apiKey: string
}

export interface MessageResponse {
    message: string
}

export interface ArrOptions {
    profiles: { id: number, name: string }[]
    rootFolders: string[]
}

export type ArrService = 'radarr' | 'sonarr';
export type TestService = 'tmdb' | ArrService;

// Admin configuration (`jellyboost-discover`, PascalCase like `PluginConfiguration.cs`).

export interface ServiceConfig {
    ProviderId: number
    Name: string
    Enabled: boolean
}

export interface RowConfig {
    Kind: RowKind
    ProviderId: number
    /** "all", "movie" or "tv". */
    MediaType: 'all' | MediaType
    Enabled: boolean
}

export interface DiscoverConfiguration {
    TmdbToken: string
    MetadataLanguage: string
    RadarrUrl: string
    RadarrApiKey: string
    RadarrQualityProfileId: number
    RadarrRootFolder: string
    /** announced, inCinemas or released. */
    RadarrMinimumAvailability: string
    SonarrUrl: string
    SonarrApiKey: string
    SonarrQualityProfileId: number
    SonarrRootFolder: string
    /** Jellyfin user ids allowed to request; empty = everyone. */
    RequestUsers: string[]
    Region: string
    NewReleaseDays: number
    RecentlyAddedDays: number
    MinVoteCount: number
    ShowOnHome: boolean
    HomePosition: number
    RecommendationsOnHome: boolean
    RecommendationsInDiscover: boolean
    Services: ServiceConfig[]
    Rows: RowConfig[]
}

/**
 * `GET Config/Effective` (admin): services and rows as used (the defaults when nothing is configured
 * yet), and the default rows. The API client returns it with PascalCase keys, whatever the server used.
 */
export interface EffectiveConfig {
    Services: ServiceConfig[]
    Rows: RowConfig[]
    DefaultRows: RowConfig[]
}
