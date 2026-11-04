/* eslint-disable compat/compat, sonarjs/no-clear-text-protocols -- test fixtures: plain-http hosts, and fetch/URLSearchParams run in jsdom */
import { describe, expect, it, vi } from 'vitest';

import { ArchiveApiError } from '../archive/api';
import { buildUrl, createPruneApi } from './api';

const BASE = 'http://jf:8096/';
const AUTH = 'MediaBrowser Client="Jellyfin Web", Token="abc"';

function setup(response: { status?: number, body?: string } = {}) {
    const fetchFn = vi.fn(async () => new Response(response.body ?? '{}', { status: response.status ?? 200 }));
    const api = createPruneApi(() => ({ basePath: BASE, authorizationHeader: AUTH }), fetchFn);
    const last = () => {
        const [ url, init ] = fetchFn.mock.calls.at(-1)! as unknown as [ string, RequestInit ];
        return { url, init };
    };
    return { api, last };
}

describe('buildUrl', () => {
    it('joins the base, the prefix and the path, leaving out empty query values', () => {
        expect(buildUrl('http://jf/', 'Notices')).toBe('http://jf/Jellyboost/Prune/Notices');
        expect(buildUrl('/web', 'Run', { confirm: null, limit: 5 })).toBe('/web/Jellyboost/Prune/Run?limit=5');
    });
});

describe('prune API', () => {
    it('asks for camelCase JSON with the token, on the routes of the server', async () => {
        const { api, last } = setup();
        await api.notices();
        expect(last().url).toBe('http://jf:8096/Jellyboost/Prune/Notices');
        expect(last().init.method).toBe('GET');
        expect(last().init.headers).toEqual({ Authorization: AUTH, Accept: 'application/json; profile="CamelCase"' });

        await api.keep('a b');
        expect(last().url).toBe('http://jf:8096/Jellyboost/Prune/Notices/a%20b/Keep');
        expect(last().init.method).toBe('POST');

        await api.undoKeep('abc');
        expect(last().url).toBe('http://jf:8096/Jellyboost/Prune/Notices/abc/Keep');
        expect(last().init.method).toBe('DELETE');
    });

    it('reads and changes keep forever on its own routes', async () => {
        const { api, last } = setup();
        await api.keepForever('a b');
        expect(last().url).toBe('http://jf:8096/Jellyboost/Prune/KeepForever/a%20b');
        expect(last().init.method).toBe('GET');
        await api.setKeepForever('abc');
        expect(last().url).toBe('http://jf:8096/Jellyboost/Prune/KeepForever/abc');
        expect(last().init.method).toBe('POST');
        await api.removeKeepForever('abc');
        expect(last().init.method).toBe('DELETE');
        await api.keepForeverList();
        expect(last().url).toBe('http://jf:8096/Jellyboost/Prune/KeepForever');
        expect(last().init.headers).toEqual({ Authorization: AUTH, Accept: 'application/json; profile="CamelCase"' });
    });

    it('treats a missing feature (404) as an error the button hides on', async () => {
        const { api } = setup({ status: 404, body: '' });
        await expect(api.keepForever('x')).rejects.toMatchObject({ status: 404 });
    });

    it('has the administrator calls', async () => {
        const { api, last } = setup();
        await api.preview();
        expect(last().url).toBe('http://jf:8096/Jellyboost/Prune/Preview');
        await api.run(false);
        expect(last().url).toBe('http://jf:8096/Jellyboost/Prune/Run');
        expect(last().init.method).toBe('POST');
        await api.run(true);
        expect(last().url).toBe('http://jf:8096/Jellyboost/Prune/Run?confirm=true');
        await api.log(50);
        expect(last().url).toBe('http://jf:8096/Jellyboost/Prune/Log?limit=50');
    });

    it('turns an error answer into an error with the server message and status', async () => {
        const { api } = setup({ status: 409, body: '"The title is no longer leaving."' });
        await expect(api.keep('x')).rejects.toMatchObject({ status: 409, message: 'The title is no longer leaving.' });
        await expect(api.keep('x')).rejects.toBeInstanceOf(ArchiveApiError);
    });

    it('is a 401 when nobody is signed in', async () => {
        const api = createPruneApi(() => undefined, vi.fn());
        await expect(api.notices()).rejects.toMatchObject({ status: 401 });
    });

    it('asks for many titles in one POST with a JSON body', async () => {
        const { api, last } = setup({ body: '{"canChange":true,"enabled":false,"kept":{}}' });
        const states = await api.keepForeverStates([ 'a', 'b' ]);
        expect(states.canChange).toBe(true);
        expect(last().url).toBe('http://jf:8096/Jellyboost/Prune/KeepForever/States');
        expect(last().init.method).toBe('POST');
        expect(last().init.body).toBe('{"itemIds":["a","b"]}');
        expect(last().init.headers).toEqual({ Authorization: AUTH, Accept: 'application/json; profile="CamelCase"', 'Content-Type': 'application/json' });
    });

    it('lets a 404 through with its status (this server has no such endpoint)', async () => {
        const { api } = setup({ status: 404, body: '' });
        await expect(api.keepForeverStates([ 'a' ])).rejects.toMatchObject({ status: 404 });
    });
});

/* eslint-enable compat/compat, sonarjs/no-clear-text-protocols */
