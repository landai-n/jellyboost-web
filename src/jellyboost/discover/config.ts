import type { DiscoverConfiguration, RowConfig, ServiceConfig } from './types';

/** The named server configuration (`GET`/`POST /System/Configuration/jellyboost-discover`). */
export const CONFIG_KEY = 'jellyboost-discover';

export const ROW_KINDS: readonly RowConfig['Kind'][] = [ 'top10', 'new', 'recent', 'popular' ];
export const ROW_MEDIA_TYPES: readonly RowConfig['MediaType'][] = [ 'all', 'movie', 'tv' ];
export const RADARR_AVAILABILITIES = [ 'announced', 'inCinemas', 'released' ] as const;

/** Capitalizes the first letter of every key, whatever the casing the server serialized with. */
export function pascalKeys<T = unknown>(value: unknown): T {
    if (Array.isArray(value)) return value.map(v => pascalKeys(v)) as T;
    if (value && typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value).map(([ k, v ]) => [ k.charAt(0).toUpperCase() + k.slice(1), pascalKeys(v) ])
        ) as T;
    }

    return value as T;
}

export const DEFAULT_CONFIG: DiscoverConfiguration = {
    TmdbToken: '',
    MetadataLanguage: '',
    RadarrUrl: '',
    RadarrApiKey: '',
    RadarrQualityProfileId: 0,
    RadarrRootFolder: '',
    RadarrMinimumAvailability: 'released',
    SonarrUrl: '',
    SonarrApiKey: '',
    SonarrQualityProfileId: 0,
    SonarrRootFolder: '',
    RequestUsers: [],
    Region: 'FR',
    NewReleaseDays: 90,
    RecentlyAddedDays: 14,
    MinVoteCount: 10,
    ShowOnHome: true,
    HomePosition: -1,
    RecommendationsOnHome: true,
    RecommendationsInDiscover: true,
    Services: [],
    Rows: []
};

/** What the server sent, over the defaults. */
export function readConfig(raw: unknown): DiscoverConfiguration {
    return { ...DEFAULT_CONFIG, ...pascalKeys<Partial<DiscoverConfiguration>>(raw) };
}

/** The form edits numbers as text, so that a field can be empty while typing. */
export interface ConfigForm extends Omit<DiscoverConfiguration,
    'NewReleaseDays' | 'RecentlyAddedDays' | 'MinVoteCount' | 'HomePosition' | 'Services' | 'Rows'
> {
    NewReleaseDays: string
    RecentlyAddedDays: string
    MinVoteCount: string
    HomePosition: string
    Services: (Omit<ServiceConfig, 'ProviderId'> & { ProviderId: string })[]
    Rows: (Omit<RowConfig, 'ProviderId'> & { ProviderId: string })[]
}

export function toForm(
    config: DiscoverConfiguration,
    services: ServiceConfig[] = config.Services,
    rows: RowConfig[] = config.Rows
): ConfigForm {
    return {
        ...config,
        NewReleaseDays: String(config.NewReleaseDays),
        RecentlyAddedDays: String(config.RecentlyAddedDays),
        MinVoteCount: String(config.MinVoteCount),
        HomePosition: String(config.HomePosition),
        Services: services.map(s => ({ ...s, Enabled: s.Enabled !== false, ProviderId: s.ProviderId ? String(s.ProviderId) : '' })),
        Rows: rows.map(r => ({ ...r, Enabled: r.Enabled !== false, MediaType: r.MediaType || 'all', ProviderId: r.ProviderId ? String(r.ProviderId) : '' }))
    };
}

export function parseIntOr(value: string, fallback: number): number {
    const n = Number.parseInt(value, 10);
    return Number.isNaN(n) ? fallback : n;
}

/**
 * The configuration to save: the latest one from the server (so fields this page does not know are
 * kept), with the form laid over it. Empty numbers fall back to their defaults; services without a
 * provider id and rows without a service are dropped.
 */
export function toPayload(latest: Record<string, unknown>, form: ConfigForm): Record<string, unknown> {
    const services: ServiceConfig[] = form.Services
        .map(s => ({ Enabled: s.Enabled, Name: s.Name.trim(), ProviderId: parseIntOr(s.ProviderId, 0) }))
        .filter(s => s.ProviderId > 0);
    const rows: RowConfig[] = form.Rows
        .map(r => ({ Enabled: r.Enabled, Kind: r.Kind, MediaType: r.MediaType, ProviderId: parseIntOr(r.ProviderId, 0) }))
        .filter(r => r.ProviderId > 0);

    return {
        ...latest,
        TmdbToken: form.TmdbToken.trim(),
        MetadataLanguage: form.MetadataLanguage.trim(),
        RadarrUrl: form.RadarrUrl.trim(),
        RadarrApiKey: form.RadarrApiKey.trim(),
        RadarrQualityProfileId: form.RadarrQualityProfileId || 0,
        RadarrRootFolder: form.RadarrRootFolder,
        RadarrMinimumAvailability: form.RadarrMinimumAvailability,
        SonarrUrl: form.SonarrUrl.trim(),
        SonarrApiKey: form.SonarrApiKey.trim(),
        SonarrQualityProfileId: form.SonarrQualityProfileId || 0,
        SonarrRootFolder: form.SonarrRootFolder,
        RequestUsers: form.RequestUsers,
        Region: (form.Region.trim() || 'FR').toUpperCase(),
        NewReleaseDays: parseIntOr(form.NewReleaseDays, 0) || 90,
        RecentlyAddedDays: parseIntOr(form.RecentlyAddedDays, 0) || 14,
        MinVoteCount: Math.max(0, parseIntOr(form.MinVoteCount, 0)),
        ShowOnHome: form.ShowOnHome,
        HomePosition: Math.max(-1, parseIntOr(form.HomePosition, -1)),
        RecommendationsOnHome: form.RecommendationsOnHome,
        RecommendationsInDiscover: form.RecommendationsInDiscover,
        Services: services,
        Rows: rows
    };
}

/** User ids are compared without dashes and case: the API and the config do not agree on the format. */
export const normalizeUserId = (id: string) => id.replace(/-/g, '').toLowerCase();

export function toggleUser(allowed: string[], userId: string, on: boolean): string[] {
    const key = normalizeUserId(userId);
    const rest = allowed.filter(id => normalizeUserId(id) !== key);
    return on ? [ ...rest, userId ] : rest;
}

export const isUserAllowed = (allowed: string[], userId: string) =>
    allowed.some(id => normalizeUserId(id) === normalizeUserId(userId));

/** Moves the item at `index` by `delta` places (-1 up, 1 down); out of range moves nothing. */
export function moveItem<T>(list: readonly T[], index: number, delta: number): T[] {
    const target = index + delta;
    if (index < 0 || index >= list.length || target < 0 || target >= list.length) return [ ...list ];
    const copy = [ ...list ];
    [ copy[index], copy[target] ] = [ copy[target], copy[index] ];
    return copy;
}
