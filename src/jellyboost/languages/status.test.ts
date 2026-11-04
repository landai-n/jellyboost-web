/* eslint-disable compat/compat, sonarjs/no-clear-text-protocols -- test fixtures: plain-http hosts, and fetch runs in jsdom */
import { describe, expect, it, vi } from 'vitest';

import { ArchiveApiError } from '../archive/api';
import { createLanguagesAdminApi, formatWhen, isTaskBusy, languageLabel, taskStateKey, type TranslationTaskState } from './status';

const AUTH = 'MediaBrowser Token="abc"';

function setup(response: { status?: number, body?: string | null } = {}) {
    const fetchFn = vi.fn(async () => new Response(response.body === undefined ? '{}' : response.body, { status: response.status ?? 200 }));
    const api = createLanguagesAdminApi(() => ({ basePath: 'http://jf:8096/', authorizationHeader: AUTH }), fetchFn);
    const last = () => fetchFn.mock.calls.at(-1)! as unknown as [ string, RequestInit ];
    return { api, last };
}

const task = (over: Partial<TranslationTaskState> = {}): TranslationTaskState => ({ state: 'Idle', progress: null, lastRunEnd: null, lastRunStatus: null, ...over });

describe('languages admin API', () => {
    it('reads the status in camelCase with the token', async () => {
        const { api, last } = setup({ body: '{"languages":[{"language":"en"}]}' });
        const status = await api.status();
        expect(status.languages[0].language).toBe('en');
        const [ url, init ] = last();
        expect(url).toBe('http://jf:8096/Jellyboost/Languages/Status');
        expect(init.method).toBe('GET');
        expect(init.headers).toEqual({ Authorization: AUTH, Accept: 'application/json; profile="CamelCase"' });
    });

    it('queues the fetch, which answers without a body', async () => {
        const { api, last } = setup({ status: 204, body: null });
        await expect(api.fetchNow()).resolves.toBeUndefined();
        expect(last()[0]).toBe('http://jf:8096/Jellyboost/Languages/Fetch');
        expect(last()[1].method).toBe('POST');
    });

    it('turns a refusal into an error with the status', async () => {
        const { api } = setup({ status: 403, body: '"Forbidden"' });
        await expect(api.status()).rejects.toEqual(new ArchiveApiError(403, 'Forbidden'));
    });

    it('needs a signed-in user', async () => {
        const api = createLanguagesAdminApi(() => undefined, vi.fn());
        await expect(api.status()).rejects.toBeInstanceOf(ArchiveApiError);
    });
});

describe('languages status labels', () => {
    it('names languages in the interface language, capitalized', () => {
        expect(languageLabel('en', 'fr')).toBe('Anglais');
        expect(languageLabel('de', 'en')).toBe('German');
        expect(languageLabel('pt-BR', 'en')).toBe('Brazilian Portuguese');
    });

    it('formats dates in the interface language, and nothing for none', () => {
        expect(formatWhen(null, 'en')).toBe('');
        expect(formatWhen('not a date', 'en')).toBe('');
        expect(formatWhen('2026-11-04T10:30:00Z', 'fr')).toMatch(/2026/);
    });

    it('says where the task stands', () => {
        expect(isTaskBusy(undefined)).toBe(false);
        expect(isTaskBusy(task({ state: 'Running' }))).toBe(true);
        expect(taskStateKey(task({ state: 'Running' }))).toBe('JellyboostLanguagesTaskRunning');
        expect(taskStateKey(task())).toBe('JellyboostLanguagesTaskNever');
        expect(taskStateKey(task({ lastRunEnd: '2026-11-04T10:30:00Z', lastRunStatus: 'Completed' }))).toBe('JellyboostLanguagesTaskLastRun');
        expect(taskStateKey(task({ lastRunEnd: '2026-11-04T10:30:00Z', lastRunStatus: 'Failed' }))).toBe('JellyboostLanguagesTaskLastRunFailed');
    });
});
/* eslint-enable compat/compat, sonarjs/no-clear-text-protocols */
