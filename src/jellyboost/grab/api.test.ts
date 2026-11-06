/* eslint-disable compat/compat, sonarjs/no-clear-text-protocols -- test fixtures: plain-http hosts, and fetch/URLSearchParams run in jsdom */
import { describe, expect, it, vi } from 'vitest';

import { ArchiveApiError } from '../archive/api';
import { buildUrl, createGrabApi, errorMessage } from './api';

const BASE = 'http://jf:8096/';
const AUTH = 'MediaBrowser Client="Jellyfin Web", Token="abc"';
const ROOT = 'http://jf:8096/Jellyboost/Grab';

function setup(response: { status?: number, body?: string } = {}) {
    const fetchFn = vi.fn(async () => new Response(response.body ?? '{}', { status: response.status ?? 200 }));
    const api = createGrabApi(() => ({ basePath: BASE, authorizationHeader: AUTH }), fetchFn);
    const last = () => {
        const [ url, init ] = fetchFn.mock.calls.at(-1)! as unknown as [ string, RequestInit ];
        return { url, init };
    };
    return { api, last };
}

describe('buildUrl', () => {
    it('joins the base, the prefix and the path, leaving out empty query values', () => {
        expect(buildUrl('http://jf/', 'health')).toBe('http://jf/Jellyboost/Grab/health');
        expect(buildUrl('/web', 'events', { after: undefined, limit: 200, x: '' })).toBe('/web/Jellyboost/Grab/events?limit=200');
    });
});

describe('errorMessage', () => {
    it('reads the error of grab, then the other shapes', () => {
        expect(errorMessage('{"error":"nothing below tier 1"}', 409)).toBe('nothing below tier 1');
        expect(errorMessage('{"title":"Bad Gateway"}', 502)).toBe('Bad Gateway');
        expect(errorMessage('boom', 502)).toBe('boom');
        expect(errorMessage('', 503)).toBe('HTTP 503');
    });
});

describe('grab API', () => {
    it('asks for camelCase JSON with the token, on the routes of the server', async () => {
        const { api, last } = setup();
        await api.health();
        expect(last().url).toBe(`${ROOT}/health`);
        expect(last().init.method).toBe('GET');
        expect(last().init.headers).toEqual({ Authorization: AUTH, Accept: 'application/json; profile="CamelCase"' });
        await api.settings();
        expect(last().url).toBe(`${ROOT}/settings`);
    });

    it('PATCHes the settings with a JSON body, null resetting a key', async () => {
        const { api, last } = setup({ body: '{"settings":[]}' });
        await expect(api.saveSettings({ maxDownloads: 5, autoUpgrade: null })).resolves.toEqual({ settings: [] });
        expect(last().url).toBe(`${ROOT}/settings`);
        expect(last().init.method).toBe('PATCH');
        expect(last().init.headers).toMatchObject({ 'Content-Type': 'application/json' });
        expect(last().init.body).toBe('{"maxDownloads":5,"autoUpgrade":null}');
    });

    it('lists the downloads by state and cancels with DELETE, with the blocklist flag only when asked', async () => {
        const { api, last } = setup();
        await api.downloads('active');
        expect(last().url).toBe(`${ROOT}/downloads?state=active`);
        await api.downloads('all');
        expect(last().url).toBe(`${ROOT}/downloads?state=all`);
        await api.cancelDownload(7);
        expect(last().url).toBe(`${ROOT}/downloads/7`);
        expect(last().init.method).toBe('DELETE');
        await api.cancelDownload(7, true);
        expect(last().url).toBe(`${ROOT}/downloads/7?blocklist=1`);
    });

    it('seeding and wanted', async () => {
        const { api, last } = setup();
        await api.seeding();
        expect(last().url).toBe(`${ROOT}/seeding`);
        await api.stopSeeding(140);
        expect(last().url).toBe(`${ROOT}/seeding/140`);
        expect(last().init.method).toBe('DELETE');
        await api.wanted();
        expect(last().url).toBe(`${ROOT}/wanted`);
    });

    it('titles, with the filters, and one title', async () => {
        const { api, last } = setup();
        await api.titles();
        expect(last().url).toBe(`${ROOT}/titles`);
        await api.titles('series', true);
        expect(last().url).toBe(`${ROOT}/titles?kind=series&wanted=1`);
        await api.title(12);
        expect(last().url).toBe(`${ROOT}/titles/12`);
    });

    it('stop, upgrade and search POST a JSON body', async () => {
        const { api, last } = setup();
        await api.stopTitle(12, { downloads: true, season: 2 });
        expect(last().url).toBe(`${ROOT}/titles/12/stop`);
        expect(last().init.method).toBe('POST');
        expect(last().init.body).toBe('{"downloads":true,"season":2}');
        await api.stopTitle(12);
        expect(last().init.body).toBe('{}');
        await api.upgradeTitle(12, { season: 2, episode: 3 });
        expect(last().url).toBe(`${ROOT}/titles/12/upgrade`);
        expect(last().init.body).toBe('{"season":2,"episode":3}');
        await api.searchTitle(12, { download: true });
        expect(last().url).toBe(`${ROOT}/titles/12/search`);
        expect(last().init.body).toBe('{"download":true}');
    });

    it('cancels an upgrade with DELETE', async () => {
        const { api, last } = setup({ body: '{"items":3}' });
        await expect(api.cancelUpgrade(12)).resolves.toEqual({ items: 3 });
        expect(last().url).toBe(`${ROOT}/titles/12/upgrade`);
        expect(last().init.method).toBe('DELETE');
        expect(last().init.body).toBeUndefined();
    });

    it('marks whether a dub exists with POST', async () => {
        const { api, last } = setup({ body: '{"id":12}' });
        await api.markDub(12, 'french', 'none');
        expect(last().url).toBe(`${ROOT}/titles/12/dub`);
        expect(last().init.method).toBe('POST');
        expect(JSON.parse(last().init.body as string)).toEqual({ language: 'french', mark: 'none' });
        await api.markDub(12, 'spanish', null);
        expect(JSON.parse(last().init.body as string)).toEqual({ language: 'spanish', mark: null });
    });

    it('previews language lists with POST', async () => {
        const { api, last } = setup({ body: '{"files":3}' });
        await api.previewLadder({ dubLanguages: 'french, spanish', subLanguages: 'english' });
        expect(last().url).toBe(`${ROOT}/settings/preview`);
        expect(last().init.method).toBe('POST');
        expect(JSON.parse(last().init.body as string)).toEqual({ dubLanguages: 'french, spanish', subLanguages: 'english' });
    });

    it('events', async () => {
        const { api, last } = setup({ body: '[]' });
        await api.events(undefined, 200);
        expect(last().url).toBe(`${ROOT}/events?limit=200`);
        await api.events(5);
        expect(last().url).toBe(`${ROOT}/events?after=5`);
        await api.latestEvents(100);
        expect(last().url).toBe(`${ROOT}/events?latest=100`);
    });

    it('turns HTTP errors into ArchiveApiError with the message of grab', async () => {
        const { api } = setup({ status: 409, body: '{"error":"nothing below tier 1"}' });
        await expect(api.upgradeTitle(1)).rejects.toMatchObject({ status: 409, message: 'nothing below tier 1' });
        await expect(api.upgradeTitle(1)).rejects.toBeInstanceOf(ArchiveApiError);
    });

    it('fails without a connection', async () => {
        const api = createGrabApi(() => undefined);
        await expect(api.health()).rejects.toMatchObject({ status: 401 });
    });
});

/* eslint-enable compat/compat, sonarjs/no-clear-text-protocols */
