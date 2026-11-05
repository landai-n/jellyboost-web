import type { ReleasesCancelResult, ReleasesItem, ReleasesRevertResult, ReleasesSearchResult } from './types';

export * from './types';

/** Route prefix of the controller. */
export const RELEASES_BASE = 'Jellyboost/Releases';

/** Asks Jellyfin for camelCase JSON (its CamelCaseJsonProfileFormatter). */
export const CAMEL_CASE_JSON = 'application/json; profile="CamelCase"';

/** The part of the SDK `Api` this module needs (so tests do not need a real one). */
export interface ReleasesApiTransport {
    basePath: string
    authorizationHeader: string
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** 403 not allowed; 404 unknown item (or jellyboost-grab does not know the file); 409 nothing to improve; 503 jellyboost-grab not configured or down. */
export class ReleasesApiError extends Error {
    constructor(public status: number, public reason: string | undefined, message: string) {
        super(message);
        this.name = 'ReleasesApiError';
    }
}

/** `base/Jellyboost/Releases/<path>` */
export function buildUrl(basePath: string, path: string): string {
    let base = basePath;
    while (base.endsWith('/')) base = base.slice(0, -1);
    return `${base}/${RELEASES_BASE}/${path}`;
}

/** The server answers errors with `{ reason, message }`; anything else (problem details, plain text) is read as a message. */
export function parseError(raw: string, status: number): { reason?: string, message: string } {
    const text = raw.trim();
    if (!text) return { message: `HTTP ${status}` };
    try {
        const json: unknown = JSON.parse(text);
        if (json && typeof json === 'object') {
            const o = json as Record<string, unknown>;
            const message = [ 'message', 'detail', 'title' ].map(k => o[k]).find((v): v is string => typeof v === 'string' && !!v);
            return { reason: typeof o.reason === 'string' ? o.reason : undefined, message: message ?? `HTTP ${status}` };
        }
        if (typeof json === 'string' && json) return { message: json };
    } catch {
        /* plain text */
    }

    return { message: text };
}

/** Creates the typed client. `getApi` is called on every request, so it follows the signed-in user. */
export function createReleasesApi(
    getApi: () => ReleasesApiTransport | undefined,
    fetchFn: FetchLike = (input, init) => fetch(input, init)
) {
    async function call<T>(method: 'GET' | 'POST' | 'DELETE', path: string): Promise<T> {
        const api = getApi();
        if (!api) throw new ReleasesApiError(401, undefined, 'not signed in');

        const res = await fetchFn(buildUrl(api.basePath, path), {
            method,
            headers: { Authorization: api.authorizationHeader, Accept: CAMEL_CASE_JSON }
        });
        if (!res.ok) {
            const { reason, message } = parseError(await res.text().catch(() => ''), res.status);
            throw new ReleasesApiError(res.status, reason, message);
        }

        return await res.json() as T;
    }

    const base = (itemId: string) => encodeURIComponent(itemId);

    return {
        /** The tiers of a movie, episode, season or series. */
        get: (itemId: string) => call<ReleasesItem>('GET', base(itemId)),
        /** Starts the search for a better version; poll `get` for progress. */
        search: (itemId: string) => call<ReleasesSearchResult>('POST', `${base(itemId)}/Search`),
        /** Cancels the running searches; the files stay as they are. */
        cancel: (itemId: string) => call<ReleasesCancelResult>('DELETE', `${base(itemId)}/Search`),
        /** "Out of sync": puts back what Jellyboost added to the file (a subtitle file or a merged dub). */
        outOfSync: (itemId: string, kind?: 'subs' | 'dub') =>
            call<ReleasesRevertResult>('POST', `${base(itemId)}/OutOfSync` + (kind ? '?kind=' + kind : ''))
    };
}

export type ReleasesApi = ReturnType<typeof createReleasesApi>;
