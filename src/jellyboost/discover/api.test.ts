/* eslint-disable compat/compat, sonarjs/no-clear-text-protocols -- test fixtures: plain-http hosts, and fetch/URLSearchParams run in jsdom */
import { describe, expect, it, vi } from 'vitest';

import { buildUrl, createDiscoverApi, DiscoverApiError } from './api';

const BASE = 'http://jf:8096/';
const AUTH = 'MediaBrowser Client="Jellyfin Web", Token="abc"';

function setup(response: { status?: number, body?: unknown } = {}) {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(response.body ?? {}), { status: response.status ?? 200 }));
    const api = createDiscoverApi(() => ({ basePath: BASE, authorizationHeader: AUTH }), fetchFn);
    const last = () => {
        const [ url, init ] = fetchFn.mock.calls.at(-1)! as unknown as [ string, RequestInit ];
        return { url, init, body: init.body ? JSON.parse(init.body as string) as unknown : undefined };
    };
    return { api, fetchFn, last };
}

describe('buildUrl', () => {
    it('joins the base (without trailing slash), the prefix and the path', () => {
        expect(buildUrl('http://jf/', 'Rows')).toBe('http://jf/Jellyboost/Discover/Rows');
        expect(buildUrl('/web-base', 'Live')).toBe('/web-base/Jellyboost/Discover/Live');
    });

    it('leaves out empty query values', () => {
        expect(buildUrl('http://jf', 'x', { a: 1, b: null, c: undefined, d: false })).toBe('http://jf/Jellyboost/Discover/x?a=1&d=false');
    });
});

describe('discover API URLs and parameters', () => {
    it('Rows', async () => {
        const { api, last } = setup();
        await api.rows();
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Rows');
        expect(last().init.method).toBe('GET');
        expect(last().init.headers).toMatchObject({ Authorization: AUTH, Accept: 'application/json' });
        expect(last().init.body).toBeUndefined();
    });

    it('Rows/{rowId}?page&type', async () => {
        const { api, last } = setup();
        await api.row('top10-8-all', 2, 'tv');
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Rows/top10-8-all?page=2&type=tv');
        await api.row('new/x y');
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Rows/new%2Fx%20y?page=1');
    });

    it('Catalog/{providerId}?type&sort&genre&page', async () => {
        const { api, last } = setup();
        await api.catalog(119, { type: 'movie', sort: 'rated', genre: 28, page: 3 });
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Catalog/119?type=movie&sort=rated&genre=28&page=3');
        await api.catalog(8, { type: 'tv', sort: 'popular', genre: null, page: 1 });
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Catalog/8?type=tv&sort=popular&page=1');
    });

    it('Search?query&type&page', async () => {
        const { api, last } = setup();
        await api.search('la haine & co', 'movie', 2);
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Search?query=la+haine+%26+co&type=movie&page=2');
    });

    it('Genres/{type}, Details/{type}/{id}, Live', async () => {
        const { api, last } = setup();
        await api.genres('tv');
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Genres/tv');
        await api.details('movie', 603);
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Details/movie/603');
        await api.live();
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Live');
    });

    it('Recommendations?type&owned', async () => {
        const { api, last } = setup();
        await api.recommendations('all', true);
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Recommendations?type=all&owned=true');
        await api.recommendations('movie');
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Recommendations?type=movie&owned=false');
    });

    it('POST Request with the controller body (mediaType, tmdbId, seasons)', async () => {
        const { api, last } = setup({ body: { message: 'ok' } });
        await expect(api.request({ mediaType: 'tv', tmdbId: 1399, seasons: [ 1, 2 ] })).resolves.toEqual({ message: 'ok' });
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Request');
        expect(last().init.method).toBe('POST');
        expect(last().init.headers).toMatchObject({ 'Content-Type': 'application/json' });
        expect(last().body).toEqual({ mediaType: 'tv', tmdbId: 1399, seasons: [ 1, 2 ] });
    });

    it('sends no seasons for movies, and null for "all seasons"', async () => {
        const { api, last } = setup();
        await api.request({ mediaType: 'movie', tmdbId: 603, seasons: [ 1 ] });
        expect(last().body).toEqual({ mediaType: 'movie', tmdbId: 603, seasons: null });
        await api.searchAgain({ mediaType: 'tv', tmdbId: 1, seasons: [] });
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Search');
        expect(last().body).toEqual({ mediaType: 'tv', tmdbId: 1, seasons: null });
    });

    it('admin: Config/Effective, Test/{service}', async () => {
        const { api, last } = setup({ body: { services: [ { providerId: 8, name: 'Netflix', enabled: true } ], rows: [], defaultRows: [] } });
        const effective = await api.effective();
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Config/Effective');
        expect(effective.Services[0]).toEqual({ ProviderId: 8, Name: 'Netflix', Enabled: true });
        expect(effective.DefaultRows).toEqual([]);

        await api.test('tmdb', { apiKey: 'k' });
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Test/tmdb');
        expect(last().body).toEqual({ apiKey: 'k' });

        await api.test('grab', { url: 'http://grab', apiKey: 'k', tokenFile: '/run/secrets/t' });
        expect(last().url).toBe('http://jf:8096/Jellyboost/Discover/Test/grab');
        expect(last().init.method).toBe('POST');
        expect(last().body).toEqual({ url: 'http://grab', apiKey: 'k', tokenFile: '/run/secrets/t' });
    });
});

describe('errors', () => {
    it('uses the message of the controller on failure', async () => {
        const { api } = setup({ status: 403, body: { message: 'Requests are closed' } });
        await expect(api.request({ mediaType: 'movie', tmdbId: 1 })).rejects.toMatchObject({
            name: 'DiscoverApiError', status: 403, message: 'Requests are closed'
        });
    });

    it('falls back to the status when the body is not JSON', async () => {
        const fetchFn = vi.fn(async () => new Response('boom', { status: 502 }));
        const api = createDiscoverApi(() => ({ basePath: BASE, authorizationHeader: AUTH }), fetchFn);
        await expect(api.rows()).rejects.toEqual(new DiscoverApiError(502, 'HTTP 502'));
    });

    it('refuses to call when nobody is signed in', async () => {
        const fetchFn = vi.fn();
        const api = createDiscoverApi(() => undefined, fetchFn);
        await expect(api.rows()).rejects.toMatchObject({ status: 401 });
        expect(fetchFn).not.toHaveBeenCalled();
    });

    it('uses the global fetch by default', async () => {
        const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"items":[],"page":1,"totalPages":1,"week":null}'));
        const api = createDiscoverApi(() => ({ basePath: BASE, authorizationHeader: AUTH }));
        await api.row('x');
        expect(spy).toHaveBeenCalledWith('http://jf:8096/Jellyboost/Discover/Rows/x?page=1', expect.objectContaining({ method: 'GET' }));
    });
});

/* eslint-enable compat/compat, sonarjs/no-clear-text-protocols */
