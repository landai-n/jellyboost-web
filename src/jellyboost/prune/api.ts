import { ArchiveApiError, CAMEL_CASE_JSON, errorMessage, type FetchLike, type Query } from '../archive/api';
import type { PruneKeepResult, PruneNotice, PruneNotices, PruneRunResult, PrunePreview } from './types';

export * from './types';

/** Route prefix of the controller. */
export const PRUNE_BASE = 'Jellyboost/Prune';

/** The part of the SDK `Api` this module needs (so tests do not need a real one). */
export interface PruneApiTransport {
    basePath: string
    authorizationHeader: string
}

/** `base/Jellyboost/Prune/<path>?<query>`; null, undefined and empty query values are left out. */
export function buildUrl(basePath: string, path: string, query: Query = {}): string {
    const search = new URLSearchParams(); // eslint-disable-line compat/compat
    for (const [ key, value ] of Object.entries(query)) {
        if (value !== null && value !== undefined && value !== '') search.set(key, String(value));
    }
    const qs = search.toString();
    let base = basePath;
    while (base.endsWith('/')) base = base.slice(0, -1);
    const suffix = qs ? `?${qs}` : '';
    return `${base}/${PRUNE_BASE}/${path}${suffix}`;
}

/** Creates the typed client. `getApi` is called on every request, so it follows the signed-in user. */
export function createPruneApi(
    getApi: () => PruneApiTransport | undefined,
    fetchFn: FetchLike = (input, init) => fetch(input, init)
) {
    async function call<T>(method: 'GET' | 'POST' | 'DELETE', path: string, query?: Query): Promise<T> {
        const api = getApi();
        if (!api) throw new ArchiveApiError(401, 'not signed in');

        const res = await fetchFn(buildUrl(api.basePath, path, query), {
            method,
            // the server's default JSON is PascalCase; this profile makes it camelCase, as the types expect
            headers: { Authorization: api.authorizationHeader, Accept: CAMEL_CASE_JSON }
        });
        if (!res.ok) throw new ArchiveApiError(res.status, errorMessage(await res.text().catch(() => ''), res.status));

        return await res.json() as T;
    }

    return {
        /** The titles leaving soon that the signed-in user can see. */
        notices: () => call<PruneNotices>('GET', 'Notices'),
        /** 403 not allowed to keep; 404 unknown; 409 no longer leaving. */
        keep: (id: string) => call<PruneKeepResult>('POST', `Notices/${encodeURIComponent(id)}/Keep`),
        /** Undo a recent keep. 409 when it is too late. */
        undoKeep: (id: string) => call<PruneNotice>('DELETE', `Notices/${encodeURIComponent(id)}/Keep`),
        /** Administrators: the dry run. */
        preview: () => call<PrunePreview>('GET', 'Preview'),
        /** Administrators: the nightly pass now. 409 when pruning is off. `confirm` goes past the nightly limits. */
        run: (confirm: boolean) => call<PruneRunResult>('POST', 'Run', { confirm: confirm || null }),
        /** Administrators: the audit log. */
        log: (limit = 200) => call<PruneNotice[]>('GET', 'Log', { limit })
    };
}

export type PruneApi = ReturnType<typeof createPruneApi>;
