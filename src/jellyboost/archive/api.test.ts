/* eslint-disable compat/compat, sonarjs/no-clear-text-protocols -- test fixtures: plain-http hosts, and fetch/URLSearchParams run in jsdom */
import { describe, expect, it, vi } from 'vitest';

import { ArchiveApiError, buildUrl, createArchiveApi, errorMessage } from './api';

const BASE = 'http://jf:8096/';
const AUTH = 'MediaBrowser Client="Jellyfin Web", Token="abc"';

function setup(response: { status?: number, body?: string } = {}) {
    const fetchFn = vi.fn(async () => new Response(response.status === 204 ? null : (response.body ?? '{}'), { status: response.status ?? 200 }));
    const api = createArchiveApi(() => ({ basePath: BASE, authorizationHeader: AUTH }), fetchFn);
    const last = () => {
        const [ url, init ] = fetchFn.mock.calls.at(-1)! as unknown as [ string, RequestInit ];
        return { url, init };
    };
    return { api, last };
}

describe('buildUrl', () => {
    it('joins the base, the prefix and the path, leaving out empty query values', () => {
        expect(buildUrl('http://jf/', 'Status')).toBe('http://jf/Jellyboost/Archive/Status');
        expect(buildUrl('/web', 'Jobs', { state: null, startIndex: 0, limit: 25, x: '' })).toBe('/web/Jellyboost/Archive/Jobs?startIndex=0&limit=25');
    });
});

describe('errorMessage', () => {
    it('reads a JSON string, problem details and plain text', () => {
        expect(errorMessage('"Archiving is not enabled."', 400)).toBe('Archiving is not enabled.');
        expect(errorMessage('{"title":"Not Found","status":404}', 404)).toBe('Not Found');
        expect(errorMessage('boom', 500)).toBe('boom');
        expect(errorMessage('', 502)).toBe('HTTP 502');
    });
});

describe('archive API', () => {
    it('Status and Jobs', async () => {
        const { api, last } = setup();
        await api.status();
        expect(last().url).toBe('http://jf:8096/Jellyboost/Archive/Status');
        expect(last().init.method).toBe('GET');
        expect(last().init.headers).toMatchObject({ Authorization: AUTH, Accept: 'application/json; profile="CamelCase"' });
        await api.jobs('failed', 50, 25);
        expect(last().url).toBe('http://jf:8096/Jellyboost/Archive/Jobs?state=failed&startIndex=50&limit=25');
    });

    it('policy preview GETs with the excluded flag only when asked, and run POSTs', async () => {
        const { api, last } = setup({ body: '{"candidates":[],"totalBytes":0}' });
        await expect(api.policyPreview(false)).resolves.toMatchObject({ totalBytes: 0 });
        expect(last().url).toBe('http://jf:8096/Jellyboost/Archive/Policy/Preview');
        expect(last().init.method).toBe('GET');
        await api.policyPreview(true);
        expect(last().url).toBe('http://jf:8096/Jellyboost/Archive/Policy/Preview?includeExcluded=true');
        await api.runPolicy();
        expect(last().url).toBe('http://jf:8096/Jellyboost/Archive/Policy/Run');
        expect(last().init.method).toBe('POST');
    });

    it('policy run surfaces the 409 of a disabled policy', async () => {
        const { api } = setup({ status: 409, body: '"The archiving policy is not enabled."' });
        await expect(api.runPolicy()).rejects.toMatchObject({ status: 409, message: 'The archiving policy is not enabled.' });
    });

    it('archive and restore POST with an optional resolution', async () => {
        const { api, last } = setup({ body: '{"queued":1}' });
        await expect(api.archive('i1')).resolves.toMatchObject({ queued: 1 });
        expect(last().url).toBe('http://jf:8096/Jellyboost/Archive/Items/i1/Archive');
        expect(last().init.method).toBe('POST');
        await api.restore('i1', 'keep-source');
        expect(last().url).toBe('http://jf:8096/Jellyboost/Archive/Items/i1/Restore?resolution=keep-source');
    });

    it('cancels with DELETE and accepts 204', async () => {
        const { api, last } = setup({ status: 204 });
        await expect(api.cancelJob('j1')).resolves.toBeUndefined();
        expect(last().init.method).toBe('DELETE');
        expect(last().url).toBe('http://jf:8096/Jellyboost/Archive/Jobs/j1');
    });

    it('Tier', async () => {
        const { api, last } = setup({ body: '{"summary":"LTS","files":[]}' });
        await expect(api.tier('a b')).resolves.toMatchObject({ summary: 'LTS' });
        expect(last().url).toBe('http://jf:8096/Jellyboost/Archive/Items/a%20b/Tier');
    });

    it('turns HTTP errors into ArchiveApiError with the server message', async () => {
        const { api } = setup({ status: 409, body: '"Only movies, series, seasons and episodes can be moved."' });
        await expect(api.archive('x')).rejects.toMatchObject({ status: 409, message: 'Only movies, series, seasons and episodes can be moved.' });
        await expect(api.archive('x')).rejects.toBeInstanceOf(ArchiveApiError);
    });

    it('fails without a connection', async () => {
        const api = createArchiveApi(() => undefined);
        await expect(api.status()).rejects.toMatchObject({ status: 401 });
    });
});

/* eslint-enable compat/compat, sonarjs/no-clear-text-protocols */
