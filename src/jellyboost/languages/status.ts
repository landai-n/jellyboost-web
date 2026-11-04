import { ArchiveApiError, CAMEL_CASE_JSON, errorMessage, type ArchiveApiTransport, type FetchLike } from '../archive/api';
import { languageName } from '../releases/tracks';

/** Route prefix of the controller. */
export const LANGUAGES_BASE = 'Jellyboost/Languages';

/** One metadata language somebody reads (`GET Jellyboost/Languages/Status`, camelCase). */
export interface LanguageStatus {
    language: string
    users: number
    userNames: string[]
    /** Items with text from TMDB in that language, episodes included. */
    translatedItems: number
    /** Movies, series, seasons and collections with a TMDB id not fetched yet. */
    missingItems: number
    lastFetchedAt: string | null
    genresFetchedAt: string | null
}

/** A language people understand that no Releases tier looks for. */
export interface UnderstoodLanguage {
    language: string
    userNames: string[]
}

/** The "Fetch metadata translations" task. */
export interface TranslationTaskState {
    state: string
    progress: number | null
    lastRunEnd: string | null
    lastRunStatus: string | null
}

export interface LanguagesStatus {
    householdLanguages: string[]
    libraryLanguages: string[]
    languages: LanguageStatus[]
    otherUnderstoodLanguages: UnderstoodLanguage[]
    task: TranslationTaskState
}

/** Creates the administrator's client. `getApi` is called on every request, so it follows the signed-in user. */
export function createLanguagesAdminApi(
    getApi: () => ArchiveApiTransport | undefined,
    fetchFn: FetchLike = (input, init) => fetch(input, init)
) {
    async function call(method: 'GET' | 'POST', path: string): Promise<Response> {
        const api = getApi();
        if (!api) throw new ArchiveApiError(401, 'not signed in');
        let base = api.basePath;
        while (base.endsWith('/')) base = base.slice(0, -1);
        const res = await fetchFn(`${base}/${LANGUAGES_BASE}/${path}`, {
            method,
            // the server's default JSON is PascalCase; this profile makes it camelCase, as the types expect
            headers: { Authorization: api.authorizationHeader, Accept: CAMEL_CASE_JSON }
        });
        if (!res.ok) throw new ArchiveApiError(res.status, errorMessage(await res.text().catch(() => ''), res.status));
        return res;
    }

    return {
        /** Where the translations stand, per language. */
        status: async () => (await call('GET', 'Status')).json() as Promise<LanguagesStatus>,
        /** Runs the fetch task now (204, no body). */
        fetchNow: async () => {
            await call('POST', 'Fetch');
        }
    };
}

export type LanguagesAdminApi = ReturnType<typeof createLanguagesAdminApi>;

/** A language named in the interface language, capitalized ("Anglais", "Portugais (Brésil)"); unknown codes as they are. */
export function languageLabel(code: string, locale: string): string {
    const name = languageName(code, locale);
    return name === code ? code : name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
}

/** A date and time in the interface language, or an empty string. */
export function formatWhen(iso: string | null | undefined, locale: string): string {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    try {
        return date.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
    } catch {
        return date.toLocaleString();
    }
}

/** Whether the task is busy (running or stopping): the button waits. */
export const isTaskBusy = (task: TranslationTaskState | undefined): boolean => !!task && task.state !== 'Idle';

/** The string key of the task's state: running, never run, last run done or failed. */
export function taskStateKey(task: TranslationTaskState): string {
    if (isTaskBusy(task)) return 'JellyboostLanguagesTaskRunning';
    if (!task.lastRunEnd) return 'JellyboostLanguagesTaskNever';
    return task.lastRunStatus === 'Completed' ? 'JellyboostLanguagesTaskLastRun' : 'JellyboostLanguagesTaskLastRunFailed';
}
