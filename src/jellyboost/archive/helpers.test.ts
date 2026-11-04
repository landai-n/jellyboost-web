import { describe, expect, it } from 'vitest';

import {
    addSample,
    allowedActions,
    canCancel,
    daysSince,
    diskLevel,
    etaSeconds,
    formatDuration,
    jobFraction,
    isWaitingForSpace,
    jobKind,
    lastActivity,
    ltsFullBanner,
    marginPosition,
    movingFiles,
    needsConfirmation,
    parseLtsFullDetail,
    speedBps,
    usedFraction
} from './helpers';

const GB = 1_000_000_000;

describe('disk bars', () => {
    it('computes used share and the margin marker', () => {
        expect(usedFraction(1000 * GB, 250 * GB)).toBeCloseTo(0.75);
        expect(usedFraction(0, 0)).toBe(0);
        expect(marginPosition(1000 * GB, 100)).toBeCloseTo(0.9);
        expect(marginPosition(1000 * GB, 0)).toBeNull();
        expect(marginPosition(10 * GB, 20)).toBeNull();
    });

    it('goes warn then full around the margin', () => {
        expect(diskLevel(1000 * GB, 100 * GB, 20)).toBe('ok');
        expect(diskLevel(1000 * GB, 30 * GB, 20)).toBe('warn');
        expect(diskLevel(1000 * GB, 10 * GB, 20)).toBe('full');
        expect(diskLevel(1000 * GB, 500 * GB, 0)).toBe('ok');
        expect(diskLevel(1000 * GB, 50 * GB, 0)).toBe('warn');
        expect(diskLevel(1000 * GB, 5 * GB, 0)).toBe('full');
    });
});

describe('speed and ETA', () => {
    it('averages over successive polls of the same job', () => {
        let s = addSample([], { jobId: 'a', bytes: 0, at: 0 });
        s = addSample(s, { jobId: 'a', bytes: 100e6, at: 5000 });
        s = addSample(s, { jobId: 'a', bytes: 300e6, at: 10_000 });
        expect(speedBps(s)).toBeCloseTo(30e6);
        expect(etaSeconds({ bytesDone: 300e6, bytesTotal: 900e6 }, speedBps(s))).toBe(20);
    });

    it('starts over for another job or when bytes go backwards, and ignores repeats', () => {
        const base = [ { jobId: 'a', bytes: 100, at: 0 }, { jobId: 'a', bytes: 200, at: 1000 } ];
        expect(addSample(base, { jobId: 'b', bytes: 5, at: 2000 })).toEqual([ { jobId: 'b', bytes: 5, at: 2000 } ]);
        expect(addSample(base, { jobId: 'a', bytes: 50, at: 2000 })).toHaveLength(1);
        expect(addSample(base, { jobId: 'a', bytes: 300, at: 1000 })).toBe(base);
        expect(addSample(base, null)).toEqual([]);
    });

    it('forgets samples older than the window', () => {
        let s = addSample([], { jobId: 'a', bytes: 0, at: 0 });
        s = addSample(s, { jobId: 'a', bytes: 10, at: 20_000 });
        s = addSample(s, { jobId: 'a', bytes: 20, at: 40_000 });
        expect(s.map(x => x.at)).toEqual([ 20_000, 40_000 ]);
    });

    it('has no speed without progress', () => {
        expect(speedBps([])).toBeNull();
        expect(speedBps([ { jobId: 'a', bytes: 5, at: 0 }, { jobId: 'a', bytes: 5, at: 5000 } ])).toBeNull();
        expect(etaSeconds({ bytesDone: 1, bytesTotal: 10 }, null)).toBeNull();
        expect(etaSeconds({ bytesDone: 10, bytesTotal: 10 }, 5)).toBeNull();
    });

    it('formats durations compactly', () => {
        expect(formatDuration(45)).toBe('45 s');
        expect(formatDuration(720)).toBe('12 min');
        expect(formatDuration(3900)).toBe('1 h 05');
        expect(formatDuration(3 * 86400 + 5 * 3600)).toBe('3 d 5 h');
    });
});

describe('confirmation', () => {
    it('asks for a series, and for a season with more than 10 files', () => {
        expect(needsConfirmation('Series', 1)).toBe(true);
        expect(needsConfirmation('Season', 10)).toBe(false);
        expect(needsConfirmation('Season', 11)).toBe(true);
        expect(needsConfirmation('Movie', 3)).toBe(false);
    });
});

describe('jobs', () => {
    it('computes progress', () => {
        expect(jobFraction({ bytesDone: 50, bytesTotal: 200, state: 'running' })).toBe(0.25);
        expect(jobFraction({ bytesDone: 0, bytesTotal: 0, state: 'queued' })).toBe(0);
        expect(jobFraction({ bytesDone: 0, bytesTotal: 0, state: 'done' })).toBe(1);
        expect(jobFraction({ bytesDone: 500, bytesTotal: 200, state: 'running' })).toBe(1);
    });

    it('cancels unfinished jobs only', () => {
        expect(canCancel({ state: 'queued' })).toBe(true);
        expect(canCancel({ state: 'running' })).toBe(true);
        expect(canCancel({ state: 'failed' })).toBe(false);
        expect(canCancel({ state: 'done' })).toBe(false);
    });

    it('reads the kind', () => {
        expect(jobKind({ kind: 'restore' })).toBe('restore');
        expect(jobKind({ kind: 'Archive' })).toBe('archive');
    });

    it('counts files in motion', () => {
        expect(movingFiles({ STS: 10, LTS: 4, ARCHIVING: 1, RESTORING: 2 })).toBe(3);
    });

    it('allows the sensible actions for a tier summary', () => {
        expect(allowedActions('STS')).toEqual({ archive: true, restore: false });
        expect(allowedActions('LTS')).toEqual({ archive: false, restore: true });
        expect(allowedActions('MIXED')).toEqual({ archive: true, restore: true });
        expect(allowedActions('MOVING')).toEqual({ archive: false, restore: false });
    });
});

describe('policy preview', () => {
    const now = Date.parse('2026-06-10T12:00:00Z');

    it('counts whole days, null without a date', () => {
        expect(daysSince('2026-06-07T12:00:00Z', now)).toBe(3);
        expect(daysSince('2026-06-10T11:00:00Z', now)).toBe(0);
        expect(daysSince('2026-06-11T12:00:00Z', now)).toBe(0);
        expect(daysSince(null, now)).toBeNull();
        expect(daysSince('nope', now)).toBeNull();
    });

    it('takes the latest of the last play and the last read from the archive', () => {
        expect(lastActivity({ lastPlayedAt: null, lastAccessAt: null })).toBeNull();
        expect(lastActivity({ lastPlayedAt: '2026-01-01T00:00:00Z', lastAccessAt: null })).toBe('2026-01-01T00:00:00Z');
        expect(lastActivity({ lastPlayedAt: '2026-01-01T00:00:00Z', lastAccessAt: '2026-03-01T00:00:00Z' })).toBe('2026-03-01T00:00:00Z');
        expect(lastActivity({ lastPlayedAt: '2026-05-01T00:00:00Z', lastAccessAt: '2026-03-01T00:00:00Z' })).toBe('2026-05-01T00:00:00Z');
    });
});

describe('archive disk full', () => {
    it('marks queued jobs deferred for space, and only those', () => {
        expect(isWaitingForSpace({ state: 'queued', deferReason: 'lts-space' })).toBe(true);
        expect(isWaitingForSpace({ state: 'queued', deferReason: null })).toBe(false);
        expect(isWaitingForSpace({ state: 'queued' })).toBe(false);
        expect(isWaitingForSpace({ state: 'running', deferReason: 'lts-space' })).toBe(false);
    });

    it('shows the banner only while the disk is full and jobs wait', () => {
        const waiting = { jobs: 3, bytesNeeded: 5 * GB, freeBytes: 2 * GB };
        expect(ltsFullBanner({ ltsFull: true, waitingForSpace: waiting })).toEqual(waiting);
        expect(ltsFullBanner({ ltsFull: false, waitingForSpace: waiting })).toBeNull();
        expect(ltsFullBanner({ ltsFull: true, waitingForSpace: null })).toBeNull();
        expect(ltsFullBanner({ ltsFull: true })).toBeNull();
        expect(ltsFullBanner({ ltsFull: true, waitingForSpace: { ...waiting, freeBytes: null } })).toBeNull();
    });

    it('reads the needed/available detail of the lts-full reason', () => {
        expect(parseLtsFullDetail('300000/250000')).toEqual({ needed: 300000, available: 250000 });
        expect(parseLtsFullDetail('x')).toBeNull();
        expect(parseLtsFullDetail(null)).toBeNull();
    });
});
