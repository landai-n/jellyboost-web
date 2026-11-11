import { pascalKeys } from './config';
import type {
    CatalogSort,
    DetailsResponse,
    EffectiveConfig,
    GenreInfo,
    LiveInfo,
    MediaType,
    MessageResponse,
    RequestBody,
    RowPage,
    RowsResponse,
    TestBody,
    TestService
} from './types';
import type { MissingRequestBody, MissingResponse } from '../missing/types';

export * from './types';

/** Route prefix of the controller. */
export const DISCOVER_BASE = 'Jellyboost/Discover';

/** The part of the SDK `Api` this module needs (so tests do not need a real one). */
export interface DiscoverApiTransport {
    basePath: string
    authorizationHeader: string
}

type QueryValue = string | number | boolean | null | undefined;
export type Query = Record<string, QueryValue>;

export class DiscoverApiError extends Error {
    constructor(public status: number, message: string) {
        super(message);
        this.name = 'DiscoverApiError';
    }
}

/** `base/Jellyboost/Discover/<path>?<query>`; null and undefined query values are left out. */
export function buildUrl(basePath: string, path: string, query: Query = {}): string {
    const search = new URLSearchParams(); // eslint-disable-line compat/compat
    for (const [key, value] of Object.entries(query)) {
        if (value !== null && value !== undefined) search.set(key, String(value));
    }
    const qs = search.toString();
    let base = basePath;
    while (base.endsWith('/')) base = base.slice(0, -1);
    const suffix = qs ? `?${qs}` : '';
    return `${base}/${DISCOVER_BASE}/${path}${suffix}`;
}

export interface CatalogQuery {
    type: MediaType
    sort: CatalogSort
    genre: number | null
    page: number
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Creates the typed client. `getApi` is called on every request, so it follows the signed-in user. */
export function createDiscoverApi(
    getApi: () => DiscoverApiTransport | undefined,
    fetchFn: FetchLike = (input, init) => fetch(input, init)
) {
    async function call<T>(method: 'GET' | 'POST', path: string, query?: Query, body?: unknown): Promise<T> {
        const api = getApi();
        if (!api) throw new DiscoverApiError(401, 'not signed in');

        const res = await fetchFn(buildUrl(api.basePath, path, query), {
            method,
            headers: {
                Authorization: api.authorizationHeader,
                Accept: 'application/json',
                ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
            },
            body: body !== undefined ? JSON.stringify(body) : undefined
        });

        if (!res.ok) {
            let message = `HTTP ${res.status}`;
            try {
                const json = await res.json() as Partial<MessageResponse>;
                if (typeof json.message === 'string') message = json.message;
            } catch {
                /* not JSON */
            }
            throw new DiscoverApiError(res.status, message);
        }

        return await res.json() as T;
    }

    return {
        /** Rows, services, home options and whether the caller may request. */
        rows: () => call<RowsResponse>('GET', 'Rows'),
        /** One page of a row. `type`: restrict to movies or series. */
        row: (rowId: string, page = 1, type: MediaType | null = null) =>
            call<RowPage>('GET', `Rows/${encodeURIComponent(rowId)}`, { page, type }),
        /** Downloads in progress, requests, and the status of every known title. */
        live: () => call<LiveInfo>('GET', 'Live'),
        /** The whole catalogue of a streaming service, a page at a time. */
        catalog: (providerId: number, { type, sort, genre, page }: CatalogQuery) =>
            call<RowPage>('GET', `Catalog/${providerId}`, { type, sort, genre, page }),
        /** Movies or series matching a text, on every service. */
        search: (query: string, type: MediaType, page = 1) =>
            call<RowPage>('GET', 'Search', { query, type, page }),
        genres: (type: MediaType) => call<GenreInfo[]>('GET', `Genres/${type}`),
        details: (type: MediaType, tmdbId: number) =>
            call<DetailsResponse>('GET', `Details/${type}/${tmdbId}`),
        /** "Recommended for you": `owned` = titles of the library (home), else titles not in it (Discover). */
        recommendations: (type: MediaType | 'all' = 'all', owned = false) =>
            call<RowPage>('GET', 'Recommendations', { type, owned }),
        request: (body: RequestBody) =>
            call<MessageResponse>('POST', 'Request', undefined, normalizeBody(body)),
        searchAgain: (body: RequestBody) =>
            call<MessageResponse>('POST', 'Search', undefined, normalizeBody(body)),
        /** A series: its seasons and what each lacks. A season: that season with its episodes. */
        missing: (itemId: string) => call<MissingResponse>('GET', `Missing/${encodeURIComponent(itemId)}`),
        /** Asks for missing seasons and episodes of a series (never turns on "follow new episodes"). */
        requestMissing: (itemId: string, body: MissingRequestBody) =>
            call<MessageResponse>('POST', `Missing/${encodeURIComponent(itemId)}/Request`, undefined, body),

        // admin only
        effective: () => call<unknown>('GET', 'Config/Effective').then(e => pascalKeys<EffectiveConfig>(e)),
        test: (service: TestService, body: TestBody) =>
            call<MessageResponse>('POST', `Test/${service}`, undefined, body)
    };
}

export type DiscoverApi = ReturnType<typeof createDiscoverApi>;

/** Seasons only make sense for series; empty lists mean "all", which the server reads from null. */
function normalizeBody(body: RequestBody): RequestBody {
    return {
        mediaType: body.mediaType,
        tmdbId: body.tmdbId,
        seasons: body.mediaType === 'tv' && body.seasons?.length ? body.seasons : null
    };
}
