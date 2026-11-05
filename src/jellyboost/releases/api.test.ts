/* eslint-disable compat/compat, sonarjs/no-clear-text-protocols -- test fixtures: plain-http hosts, and fetch runs in jsdom */
import { describe, expect, it, vi } from 'vitest';

import { buildUrl, createReleasesApi, parseError, ReleasesApiError } from './api';

const BASE = 'http://jf:8096/';
const AUTH = 'MediaBrowser Client="Jellyfin Web", Token="abc"';

function setup(response: { status?: number, body?: string } = {}) {
    const fetchFn = vi.fn(async () => new Response(response.body ?? '{}', { status: response.status ?? 200 }));
    const api = createReleasesApi(() => ({ basePath: BASE, authorizationHeader: AUTH }), fetchFn);
    const last = () => {
        const [ url, init ] = fetchFn.mock.calls.at(-1)! as unknown as [ string, RequestInit ];
        return { url, init };
    };
    return { api, last };
}

describe('buildUrl', () => {
    it('joins the base, the prefix and the path', () => {
        expect(buildUrl('http://jf/', 'abc')).toBe('http://jf/Jellyboost/Releases/abc');
        expect(buildUrl('/web//', 'abc/Search')).toBe('/web/Jellyboost/Releases/abc/Search');
    });
});

describe('parseError', () => {
    it('reads the server error, problem details, a JSON string and plain text', () => {
        expect(parseError('{"reason":"not-configured","message":"jellyboost-grab is not configured."}', 503))
            .toEqual({ reason: 'not-configured', message: 'jellyboost-grab is not configured.' });
        expect(parseError('{"title":"Forbidden","status":403}', 403)).toEqual({ reason: undefined, message: 'Forbidden' });
        expect(parseError('"nope"', 400)).toEqual({ message: 'nope' });
        expect(parseError('boom', 500)).toEqual({ message: 'boom' });
        expect(parseError('', 502)).toEqual({ message: 'HTTP 502' });
    });
});

describe('releases API', () => {
    it('GET sends the token and asks for camelCase JSON', async () => {
        const { api, last } = setup({ body: '{"itemId":"i1","fileCount":1}' });
        await expect(api.get('i1')).resolves.toMatchObject({ fileCount: 1 });
        expect(last().url).toBe('http://jf:8096/Jellyboost/Releases/i1');
        expect(last().init.method).toBe('GET');
        expect(last().init.headers).toMatchObject({ Authorization: AUTH, Accept: 'application/json; profile="CamelCase"' });
    });

    it('search POSTs and cancel DELETEs the Search resource', async () => {
        const { api, last } = setup({ body: '{"started":1}' });
        await expect(api.search('a b')).resolves.toMatchObject({ started: 1 });
        expect(last().url).toBe('http://jf:8096/Jellyboost/Releases/a%20b/Search');
        expect(last().init.method).toBe('POST');
        await api.cancel('i1');
        expect(last().url).toBe('http://jf:8096/Jellyboost/Releases/i1/Search');
        expect(last().init.method).toBe('DELETE');
    });

    it('outOfSync POSTs the OutOfSync resource, with the kind when given', async () => {
        const { api, last } = setup({ body: '{"reverted":[{"kind":"subs","status":"reverted"}]}' });
        await expect(api.outOfSync('i1')).resolves.toMatchObject({ reverted: [{ kind: 'subs' }] });
        expect(last().url).toBe('http://jf:8096/Jellyboost/Releases/i1/OutOfSync');
        expect(last().init.method).toBe('POST');
        await api.outOfSync('i1', 'dub');
        expect(last().url).toBe('http://jf:8096/Jellyboost/Releases/i1/OutOfSync?kind=dub');
    });

    it('turns an error answer into a ReleasesApiError with status and reason', async () => {
        const { api } = setup({ status: 503, body: '{"reason":"unreachable","message":"jellyboost-grab cannot be reached."}' });
        const error = await api.get('i1').catch((e: unknown) => e);
        expect(error).toBeInstanceOf(ReleasesApiError);
        expect(error).toMatchObject({ status: 503, reason: 'unreachable', message: 'jellyboost-grab cannot be reached.' });
    });

    it('fails with 401 when nobody is signed in, without calling the server', async () => {
        const fetchFn = vi.fn();
        const api = createReleasesApi(() => undefined, fetchFn);
        await expect(api.get('i1')).rejects.toMatchObject({ status: 401 });
        expect(fetchFn).not.toHaveBeenCalled();
    });
});

/* eslint-enable compat/compat, sonarjs/no-clear-text-protocols */
