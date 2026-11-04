import type {
    ArchiveItemTier,
    ArchiveJobPage,
    ArchiveRequestResult,
    ArchiveStatus,
    MigrationReport,
    MigrationStatus,
    Resolution
} from './types';

export * from './types';

/** Route prefix of the controller. */
export const ARCHIVE_BASE = 'Jellyboost/Archive';

/** The part of the SDK `Api` this module needs (so tests do not need a real one). */
export interface ArchiveApiTransport {
    basePath: string
    authorizationHeader: string
}

type QueryValue = string | number | boolean | null | undefined;
export type Query = Record<string, QueryValue>;
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export class ArchiveApiError extends Error {
    constructor(public status: number, message: string) {
        super(message);
        this.name = 'ArchiveApiError';
    }
}

/** `base/Jellyboost/Archive/<path>?<query>`; null and undefined query values are left out. */
export function buildUrl(basePath: string, path: string, query: Query = {}): string {
    const search = new URLSearchParams(); // eslint-disable-line compat/compat
    for (const [ key, value ] of Object.entries(query)) {
        if (value !== null && value !== undefined && value !== '') search.set(key, String(value));
    }
    const qs = search.toString();
    let base = basePath;
    while (base.endsWith('/')) base = base.slice(0, -1);
    const suffix = qs ? `?${qs}` : '';
    return `${base}/${ARCHIVE_BASE}/${path}${suffix}`;
}

/** The server answers errors with a JSON string, a problem-details object or plain text. */
export function errorMessage(raw: string, status: number): string {
    const text = raw.trim();
    if (!text) return `HTTP ${status}`;
    try {
        const json: unknown = JSON.parse(text);
        if (typeof json === 'string') return json || `HTTP ${status}`;
        if (json && typeof json === 'object') {
            const o = json as Record<string, unknown>;
            for (const key of [ 'message', 'detail', 'title' ]) {
                if (typeof o[key] === 'string' && o[key]) return o[key];
            }
        }
    } catch {
        /* plain text */
    }

    return text;
}

/** Asks Jellyfin for camelCase JSON (its CamelCaseJsonProfileFormatter). */
export const CAMEL_CASE_JSON = 'application/json; profile="CamelCase"';

/** Creates the typed client. `getApi` is called on every request, so it follows the signed-in user. */
export function createArchiveApi(
    getApi: () => ArchiveApiTransport | undefined,
    fetchFn: FetchLike = (input, init) => fetch(input, init)
) {
    async function call<T>(method: 'GET' | 'POST' | 'DELETE', path: string, query?: Query): Promise<T | undefined> {
        const api = getApi();
        if (!api) throw new ArchiveApiError(401, 'not signed in');

        const res = await fetchFn(buildUrl(api.basePath, path, query), {
            method,
            // the server's default JSON is PascalCase; this profile makes it camelCase, as the types in types.ts expect
            headers: { Authorization: api.authorizationHeader, Accept: CAMEL_CASE_JSON }
        });
        if (!res.ok) throw new ArchiveApiError(res.status, errorMessage(await res.text().catch(() => ''), res.status));
        if (res.status === 204) return undefined;

        return await res.json() as T;
    }

    const get = async <T>(path: string, query?: Query) => (await call<T>('GET', path, query)) as T;

    return {
        /** Archiverr migration; `dryRun` only reports (the server defaults to a dry run too, but this always says it). */
        migrateArchiverr: async (dryRun: boolean) =>
            (await call<MigrationReport>('POST', 'Migration/Archiverr', { dryRun })) as MigrationReport,
        /** Starts the migration in the background (202); 409 when a run is already in progress. Follow it with `migrationStatus`. */
        startArchiverrMigration: async (dryRun: boolean) =>
            (await call<MigrationStatus>('POST', 'Migration/Archiverr', { dryRun, wait: false })) as MigrationStatus,
        migrationStatus: () => get<MigrationStatus>('Migration/Archiverr/Status'),
        status: () => get<ArchiveStatus>('Status'),
        jobs: (state: string | null, startIndex: number, limit: number) =>
            get<ArchiveJobPage>('Jobs', { state, startIndex, limit }),
        /** 404 job unknown; 409 the job already ended. */
        cancelJob: async (id: string) => {
            await call<void>('DELETE', `Jobs/${encodeURIComponent(id)}`);
        },
        tier: (itemId: string) => get<ArchiveItemTier>(`Items/${encodeURIComponent(itemId)}/Tier`),
        /** 400 archiving off or bad resolution; 404 item unknown; 409 item type not supported. */
        archive: async (itemId: string, resolution?: Resolution) =>
            (await call<ArchiveRequestResult>('POST', `Items/${encodeURIComponent(itemId)}/Archive`, { resolution })) as ArchiveRequestResult,
        restore: async (itemId: string, resolution?: Resolution) =>
            (await call<ArchiveRequestResult>('POST', `Items/${encodeURIComponent(itemId)}/Restore`, { resolution })) as ArchiveRequestResult
    };
}

export type ArchiveApi = ReturnType<typeof createArchiveApi>;
