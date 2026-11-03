import { describe, expect, it } from 'vitest';

import {
    DEFAULT_CONFIG,
    isUserAllowed,
    moveItem,
    parseIntOr,
    pascalKeys,
    readConfig,
    toForm,
    toggleUser,
    toPayload
} from './config';

describe('pascalKeys', () => {
    it('capitalizes keys at any depth, leaving values alone', () => {
        expect(pascalKeys({ services: [ { providerId: 8, name: 'x' } ], Rows: [], a: { b: 'c' } }))
            .toEqual({ Services: [ { ProviderId: 8, Name: 'x' } ], Rows: [], A: { B: 'c' } });
    });
});

describe('config form', () => {
    it('reads the server config over the defaults', () => {
        const c = readConfig({ tmdbToken: 't', Region: 'BE' });
        expect(c.TmdbToken).toBe('t');
        expect(c.Region).toBe('BE');
        expect(c.NewReleaseDays).toBe(DEFAULT_CONFIG.NewReleaseDays);
    });

    it('turns numbers into text and back, with the old page\'s fallbacks', () => {
        const form = toForm(readConfig({}));
        expect(form.HomePosition).toBe('-1');
        const payload = toPayload({ Unknown: 1 }, { ...form, NewReleaseDays: '', RecentlyAddedDays: 'x', MinVoteCount: '-5', HomePosition: '-9', Region: ' be ' });
        expect(payload).toMatchObject({ Unknown: 1, NewReleaseDays: 90, RecentlyAddedDays: 14, MinVoteCount: 0, HomePosition: -1, Region: 'BE' });
    });

    it('drops services without a provider id and rows without a service', () => {
        const form = toForm(readConfig({}), [
            { Enabled: true, Name: ' Netflix ', ProviderId: 8 },
            { Enabled: true, Name: 'blank', ProviderId: 0 }
        ], [
            { Enabled: false, Kind: 'top10', MediaType: 'all', ProviderId: 8 },
            { Enabled: true, Kind: 'new', MediaType: 'tv', ProviderId: 0 }
        ]);
        form.Services.push({ Enabled: true, Name: 'new', ProviderId: '' });
        const payload = toPayload({}, form);
        expect(payload.Services).toEqual([ { Enabled: true, Name: 'Netflix', ProviderId: 8 } ]);
        expect(payload.Rows).toEqual([ { Enabled: false, Kind: 'top10', MediaType: 'all', ProviderId: 8 } ]);
    });

    it('parses integers with a fallback', () => {
        expect(parseIntOr('12', 0)).toBe(12);
        expect(parseIntOr('', 7)).toBe(7);
    });
});

describe('users and ordering', () => {
    it('compares user ids without dashes and case', () => {
        const allowed = [ 'ABCDEF01-2345-6789-abcd-ef0123456789' ];
        expect(isUserAllowed(allowed, 'abcdef0123456789abcdef0123456789')).toBe(true);
        expect(toggleUser(allowed, 'abcdef0123456789abcdef0123456789', false)).toEqual([]);
        expect(toggleUser([], 'x1', true)).toEqual([ 'x1' ]);
    });

    it('moves items and stays inside the list', () => {
        expect(moveItem([ 1, 2, 3 ], 1, -1)).toEqual([ 2, 1, 3 ]);
        expect(moveItem([ 1, 2, 3 ], 1, 1)).toEqual([ 1, 3, 2 ]);
        expect(moveItem([ 1, 2, 3 ], 0, -1)).toEqual([ 1, 2, 3 ]);
        expect(moveItem([ 1, 2, 3 ], 2, 1)).toEqual([ 1, 2, 3 ]);
    });
});
