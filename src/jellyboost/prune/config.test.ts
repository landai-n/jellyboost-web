import { describe, expect, it } from 'vitest';

import { DEFAULT_CONFIG, isValid, readConfig, toForm, toPayload, validate } from './config';

describe('prune configuration', () => {
    it('starts off, with the defaults of the spec', () => {
        expect(readConfig({})).toEqual(DEFAULT_CONFIG);
        expect(DEFAULT_CONFIG).toMatchObject({ Enabled: false, LowFreePercent: 10, TargetFreePercent: 15, NoticeDays: 7, MinAgeDays: 90, MaxTitlesPerNight: 20, MaxGigabytesPerNight: 500 });
    });

    it('reads the server (PascalCase or camelCase) over the defaults', () => {
        expect(readConfig({ Enabled: true, noticeDays: 3 })).toMatchObject({ Enabled: true, NoticeDays: 3, LowFreePercent: 10 });
    });

    it('validates ranges and that the target is above the low mark', () => {
        const form = toForm(DEFAULT_CONFIG);
        expect(isValid(validate(form))).toBe(true);
        expect(validate({ ...form, NoticeDays: '0' }).NoticeDays).toBe('range');
        expect(validate({ ...form, MaxTitlesPerNight: 'abc' }).MaxTitlesPerNight).toBe('range');
        expect(validate({ ...form, LowFreePercent: '20' }).TargetFreePercent).toBe('order');
        expect(validate({ ...form, LowFreePercent: '14' }).TargetFreePercent).toBeUndefined();
    });

    it('saves over the latest values, keeping what this page does not know', () => {
        const payload = toPayload({ Other: 1, NoticeDays: 7 }, { ...toForm(DEFAULT_CONFIG), Enabled: true, NoticeDays: '10', MinAgeDays: '' });
        expect(payload).toMatchObject({ Other: 1, Enabled: true, NoticeDays: 10 });
        expect(payload.MinAgeDays).toBeUndefined();
    });
});
