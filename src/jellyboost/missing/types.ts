/** Where a season or an episode stands next to what Jellyfin has (`GET Jellyboost/Discover/Missing/{itemId}`). */
export type MissingState = 'available' | 'partial' | 'missing' | 'upcoming' | 'requested' | 'downloading';

export interface MissingEpisode {
    season: number
    episode: number
    name: string | null
    /** ISO date; null when TMDB has none. */
    airDate: string | null
    state: MissingState
    /** 0 to 1, while downloading. */
    progress: number | null
}

export interface MissingSeason {
    seasonNumber: number
    name: string | null
    episodeCount: number
    /** Aired episodes that can be requested. */
    missingCount: number
    state: MissingState
    progress: number | null
    /** Only on a season page, and only when `episodesKnown`. */
    episodes: MissingEpisode[] | null
}

export interface MissingResponse {
    canRequest: boolean
    /** jellyboost-grab knows the episodes; else only whole seasons can be asked for. */
    episodesKnown: boolean
    seasons: MissingSeason[]
}

/** Body of `POST Jellyboost/Discover/Missing/{itemId}/Request`. */
export interface MissingRequestBody {
    seasons?: number[]
    episodes?: { season: number, episode: number }[]
}
