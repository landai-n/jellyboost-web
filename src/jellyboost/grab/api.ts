import { ArchiveApiError, CAMEL_CASE_JSON, errorMessage as archiveErrorMessage, type FetchLike, type Query } from '../archive/api';
import type {
    GrabDownload,
    GrabEvent,
    GrabDubMark,
    GrabLadderPreview,
    GrabLadderPreviewRequest,
    GrabHealth,
    GrabSearchOptions,
    GrabSeeding,
    GrabSettings,
    GrabSettingsPatch,
    GrabStopOptions,
    GrabStopResult,
    GrabTitle,
    GrabTitleSummary,
    GrabUpgradeOptions,
    GrabWanted
} from './types';

export * from './types';

/** Route prefix of the controller, which forwards to jellyboost-grab. */
export const GRAB_BASE = 'Jellyboost/Grab';

/** The part of the SDK `Api` this module needs (so tests do not need a real one). */
export interface GrabApiTransport {
    basePath: string
    authorizationHeader: string
}

/** `base/Jellyboost/Grab/<path>?<query>`; null, undefined and empty query values are left out. */
export function buildUrl(basePath: string, path: string, query: Query = {}): string {
    const search = new URLSearchParams(); // eslint-disable-line compat/compat
    for (const [ key, value ] of Object.entries(query)) {
        if (value !== null && value !== undefined && value !== '') search.set(key, String(value));
    }
    const qs = search.toString();
    let base = basePath;
    while (base.endsWith('/')) base = base.slice(0, -1);
    const suffix = qs ? `?${qs}` : '';
    return `${base}/${GRAB_BASE}/${path}${suffix}`;
}

/** Grab answers errors with `{"error": "..."}` (400, 404, 409, 503); the proxy may add plain text or problem details (502). */
export function errorMessage(raw: string, status: number): string {
    try {
        const json: unknown = JSON.parse(raw.trim());
        if (json && typeof json === 'object') {
            const error = (json as Record<string, unknown>).error;
            if (typeof error === 'string' && error) return error;
        }
    } catch {
        /* not JSON */
    }

    return archiveErrorMessage(raw, status);
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

const id = (value: number) => encodeURIComponent(String(value));

/** Creates the typed client. `getApi` is called on every request, so it follows the signed-in user. */
export function createGrabApi(
    getApi: () => GrabApiTransport | undefined,
    fetchFn: FetchLike = (input, init) => fetch(input, init)
) {
    async function call<T>(method: Method, path: string, query?: Query, body?: unknown): Promise<T> {
        const api = getApi();
        if (!api) throw new ArchiveApiError(401, 'not signed in');

        const res = await fetchFn(buildUrl(api.basePath, path, query), {
            method,
            headers: {
                Authorization: api.authorizationHeader,
                Accept: CAMEL_CASE_JSON,
                ...(body === undefined ? {} : { 'Content-Type': 'application/json' })
            },
            ...(body === undefined ? {} : { body: JSON.stringify(body) })
        });
        if (!res.ok) throw new ArchiveApiError(res.status, errorMessage(await res.text().catch(() => ''), res.status));

        return await res.json() as T;
    }

    return {
        health: () => call<GrabHealth>('GET', 'health'),
        settings: () => call<GrabSettings>('GET', 'settings'),
        /** Only the keys to change; null resets a key to its default. Answers the whole list, like `settings`. 400 on a bad value. */
        saveSettings: (patch: GrabSettingsPatch) => call<GrabSettings>('PATCH', 'settings', undefined, patch),
        /** Newest first. `all` also lists the finished ones. */
        downloads: (state: 'active' | 'all') => call<GrabDownload[]>('GET', 'downloads', { state }),
        /** Only queued, downloading, completed and importing can be cancelled (409 otherwise). `blocklist` never takes the release again. */
        cancelDownload: (downloadId: number, blocklist = false) =>
            call<GrabDownload>('DELETE', `downloads/${id(downloadId)}`, { blocklist: blocklist ? 1 : null }),
        /** What new language lists would change, without saving them. 400 for lists that make no ladder. */
        previewLadder: (lists: GrabLadderPreviewRequest) => call<GrabLadderPreview>('POST', 'settings/preview', undefined, lists),
        seeding: () => call<GrabSeeding>('GET', 'seeding'),
        /** Removes the torrent and its downloaded copy from Deluge; the library file stays. */
        stopSeeding: (downloadId: number) => call<{ removed: boolean }>('DELETE', `seeding/${id(downloadId)}`),
        wanted: () => call<GrabWanted[]>('GET', 'wanted'),
        titles: (kind?: 'movie' | 'series', wanted = false) =>
            call<GrabTitleSummary[]>('GET', 'titles', { kind, wanted: wanted ? 1 : null }),
        title: (titleId: number) => call<GrabTitle>('GET', `titles/${id(titleId)}`),
        /** Stops searching and following (one season with `season`); `downloads` also cancels the running ones. */
        stopTitle: (titleId: number, options: GrabStopOptions = {}) =>
            call<GrabStopResult>('POST', `titles/${id(titleId)}/stop`, undefined, options),
        /** Asks for a better version of the title, a season or an episode. 409 when everything is already tier 1. */
        upgradeTitle: (titleId: number, options: GrabUpgradeOptions = {}) =>
            call<{ items: number }>('POST', `titles/${id(titleId)}/upgrade`, undefined, options),
        /** Marks whether a dub exists in a dub language; null lets the searches decide. Answers the title. */
        markDub: (titleId: number, language: string, mark: GrabDubMark) =>
            call<GrabTitle>('POST', `titles/${id(titleId)}/dub`, undefined, { language, mark }),
        cancelUpgrade: (titleId: number) => call<{ items: number }>('DELETE', `titles/${id(titleId)}/upgrade`),
        searchTitle: (titleId: number, options: GrabSearchOptions = {}) =>
            call<unknown>('POST', `titles/${id(titleId)}/search`, undefined, options),
        /** Oldest first: after a cursor, or the newest `latest`. */
        events: (after?: number, limit?: number) => call<GrabEvent[]>('GET', 'events', { after, limit }),
        latestEvents: (latest: number) => call<GrabEvent[]>('GET', 'events', { latest })
    };
}

export type GrabApi = ReturnType<typeof createGrabApi>;
