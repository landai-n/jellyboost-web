/* eslint-disable compat/compat, sonarjs/no-clear-text-protocols -- test fixtures: plain-http hosts, and Response runs in jsdom */
import { describe, expect, it } from 'vitest';

import { createServicesApi, type ServiceInfo, versionDiffers } from './api';

const service = (over: Partial<ServiceInfo> = {}): ServiceInfo => ({
    name: 'jellyboost-grab',
    url: 'http://127.0.0.1:7980',
    version: '1.0.0',
    reachable: true,
    lastSeen: '2026-11-05T10:00:00Z',
    expectedVersion: '1.0.0',
    ...over
});

describe('services api', () => {
    it('lists the services with the admin token, asking for camelCase', async () => {
        let seen: { url: string, init?: RequestInit } | undefined;
        const api = createServicesApi(
            () => ({ basePath: 'http://jf:8096/', authorizationHeader: 'MediaBrowser Token="t"' }),
            (url, init) => {
                seen = { url, init };
                return Promise.resolve(new Response(JSON.stringify([ service() ])));
            }
        );

        const list = await api.list();

        expect(list).toHaveLength(1);
        expect(seen?.url).toBe('http://jf:8096/Jellyboost/Services');
        expect(seen?.init?.headers).toMatchObject({ Authorization: 'MediaBrowser Token="t"', Accept: 'application/json; profile="CamelCase"' });
    });

    it('fails when signed out or refused', async () => {
        await expect(createServicesApi(() => undefined).list()).rejects.toThrow('not signed in');
        const refused = createServicesApi(() => ({ basePath: 'x', authorizationHeader: 'y' }), () => Promise.resolve(new Response('', { status: 403 })));
        await expect(refused.list()).rejects.toThrow('HTTP 403');
    });

    it('warns only when both versions are known and differ', () => {
        expect(versionDiffers(service())).toBe(false);
        expect(versionDiffers(service({ version: '1.1.0' }))).toBe(true);
        expect(versionDiffers(service({ expectedVersion: null }))).toBe(false);
        expect(versionDiffers(service({ version: null }))).toBe(false);
    });
});

/* eslint-enable compat/compat, sonarjs/no-clear-text-protocols */
