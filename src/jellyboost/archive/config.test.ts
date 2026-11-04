import { describe, expect, it } from 'vitest';

import { DEFAULT_CONFIG, isValid, needsRestart, parseWhole, readConfig, toForm, toPayload, validate } from './config';

describe('archive config', () => {
    it('reads the server config (any casing) over the defaults', () => {
        const c = readConfig({ enabled: true, ltsRoot: '/lts' });
        expect(c).toMatchObject({ Enabled: true, LtsRoot: '/lts', PrewarmMB: DEFAULT_CONFIG.PrewarmMB });
    });

    it('keeps unknown settings and overlays the form on the latest config', () => {
        const form = { ...toForm(readConfig({})), Enabled: true, LtsRoot: ' /mnt/lts ', ThrottleWhileStreamingMBps: '35' };
        expect(toPayload({ Future: 'x', ThrottleWhileStreamingMBps: 1 }, form)).toMatchObject({
            Future: 'x', Enabled: true, LtsRoot: '/mnt/lts', ThrottleWhileStreamingMBps: 35, PrewarmMB: 4
        });
    });

    it('parses whole numbers only', () => {
        expect(parseWhole(' 12 ')).toBe(12);
        expect(parseWhole('-1')).toBe(-1);
        for (const bad of [ '', '1.5', 'abc', '1e3' ]) expect(parseWhole(bad)).toBeNull();
    });

    it('validates', () => {
        expect(isValid(validate(toForm(readConfig({}))))).toBe(true);
        const on = { ...toForm(readConfig({})), Enabled: true };
        expect(validate(on).LtsRoot).toBe('required');
        expect(validate({ ...on, LtsRoot: '/x', ThrottleWhileStreamingMBps: '0' }).ThrottleWhileStreamingMBps).toBeUndefined();
        expect(validate({ ...on, LtsRoot: '/x', ThrottleWhileStreamingMBps: '-1' }).ThrottleWhileStreamingMBps).toBe('range');
        expect(validate({ ...on, LtsRoot: '/x', StsFreeSpaceMarginGB: '' }).StsFreeSpaceMarginGB).toBe('range');
        expect(validate({ ...on, LtsRoot: '/x', LtsDeleteWindowStartHour: '24' }).LtsDeleteWindowStartHour).toBe('range');
        expect(validate({ ...on, LtsRoot: '/x', LtsDeleteWindowStartHour: '2' }).LtsDeleteWindowEndHour).toBe('pair');
        expect(isValid(validate({ ...on, LtsRoot: '/x', LtsDeleteWindowStartHour: '2', LtsDeleteWindowEndHour: '5' }))).toBe(true);
    });

    it('asks for a restart when the switch or the LTS root change', () => {
        const saved = readConfig({ Enabled: true, LtsRoot: '/a' });
        expect(needsRestart(saved, toForm(saved))).toBe(false);
        expect(needsRestart(saved, { ...toForm(saved), LtsRoot: '/b' })).toBe(true);
        expect(needsRestart(saved, { ...toForm(saved), Enabled: false })).toBe(true);
        expect(needsRestart(saved, { ...toForm(saved), PrewarmMB: '8' })).toBe(false);
    });

    it('has the policy off by default, and old configs without it still read', () => {
        const c = readConfig({ Enabled: true, LtsRoot: '/lts', PrewarmMB: 8 });
        expect(c).toMatchObject({ PolicyEnabled: false, PolicyMinAgeDays: 90, PolicyUnplayedDays: 60, PolicyMode: 'all', PolicyTargetFreePercent: 20 });
        expect(toForm(c)).toMatchObject({ PolicyEnabled: false, PolicyMinAgeDays: '90', PolicyUnplayedDays: '60', PolicyMode: 'all', PolicyTargetFreePercent: '20' });
        expect(toForm(readConfig({ PolicyMode: 'nonsense' })).PolicyMode).toBe('all');
    });

    it('validates the policy numbers; the target only in until-free mode', () => {
        const form = toForm(readConfig({}));
        expect(validate({ ...form, PolicyMinAgeDays: '-1' }).PolicyMinAgeDays).toBe('range');
        expect(validate({ ...form, PolicyUnplayedDays: '' }).PolicyUnplayedDays).toBe('range');
        expect(validate({ ...form, PolicyTargetFreePercent: '500' }).PolicyTargetFreePercent).toBeUndefined();
        expect(validate({ ...form, PolicyMode: 'untilFree', PolicyTargetFreePercent: '100' }).PolicyTargetFreePercent).toBe('range');
        expect(validate({ ...form, PolicyMode: 'untilFree', PolicyTargetFreePercent: '0' }).PolicyTargetFreePercent).toBe('range');
        expect(isValid(validate({ ...form, PolicyMode: 'untilFree', PolicyTargetFreePercent: '15' }))).toBe(true);
    });

    it('saves the policy settings over the latest config, without asking for a restart', () => {
        const saved = readConfig({ Enabled: true, LtsRoot: '/a' });
        const form = { ...toForm(saved), PolicyEnabled: true, PolicyMinAgeDays: '120', PolicyMode: 'untilFree' as const, PolicyTargetFreePercent: '25' };
        expect(toPayload({ Future: 1 }, form)).toMatchObject({
            Future: 1, PolicyEnabled: true, PolicyMinAgeDays: 120, PolicyUnplayedDays: 60, PolicyMode: 'untilFree', PolicyTargetFreePercent: 25
        });
        expect(needsRestart(saved, form)).toBe(false);
    });
});
