import { describe, expect, it } from 'vitest';

import { canKeep, canKeepForever, countdownKey, daysLeft, displayNames, hasLeavingRow, keepForeverView, noticesForItem, pending, sortedBySoonest } from './notices';
import type { PruneKeepForeverState, PruneNotice } from './types';

const NOW = Date.parse('2026-11-10T12:00:00Z');
const days = (n: number) => new Date(NOW + (n * 86_400_000)).toISOString();

const notice = (patch: Partial<PruneNotice> = {}): PruneNotice => ({
    id: 'n1',
    kind: 'movie',
    itemId: 'm1',
    seriesId: null,
    title: 'A Movie',
    seriesName: null,
    seasonNumber: null,
    bytes: 1,
    announcedAt: days(-1),
    pruneAt: days(5),
    daysLeft: 5,
    state: 'pending',
    canKeep: true,
    resolvedAt: null,
    resolvedByName: null,
    reason: null,
    note: null,
    freedBytes: 0,
    replacesNoticeId: null,
    canKeepForever: true,
    keptForever: false,
    ...patch
});

describe('daysLeft', () => {
    it('rounds up whole days, with a minute of slack for a fresh notice', () => {
        expect(daysLeft(days(7), NOW)).toBe(7);
        expect(daysLeft(days(7), NOW - 30_000)).toBe(7);
        expect(daysLeft(days(4.2), NOW)).toBe(5);
        expect(daysLeft(days(1), NOW)).toBe(1);
        expect(daysLeft(days(0.5), NOW)).toBe(1);
    });

    it('is 0 on the day, when the date passed and for a bad date', () => {
        expect(daysLeft(days(0), NOW)).toBe(0);
        expect(daysLeft(days(-3), NOW)).toBe(0);
        expect(daysLeft('nonsense', NOW)).toBe(0);
    });
});

describe('countdownKey', () => {
    it('says today, tomorrow, then the number of days', () => {
        expect(countdownKey(0)).toEqual({ key: 'JellyboostLeavesToday', count: null });
        expect(countdownKey(1)).toEqual({ key: 'JellyboostLeavesTomorrow', count: null });
        expect(countdownKey(5)).toEqual({ key: 'JellyboostLeavesInDays', count: 5 });
    });
});

describe('row visibility', () => {
    it('shows the row only when a notice is waiting', () => {
        expect(hasLeavingRow(undefined)).toBe(false);
        expect(hasLeavingRow([])).toBe(false);
        expect(hasLeavingRow([ notice({ state: 'kept' }), notice({ state: 'pruned' }), notice({ state: 'cancelled-by-system' }) ])).toBe(false);
        expect(hasLeavingRow([ notice() ])).toBe(true);
    });

    it('keeps only pending notices and sorts the soonest first', () => {
        const list = [ notice({ id: 'b', title: 'B', pruneAt: days(6) }), notice({ id: 'a', title: 'A', pruneAt: days(2) }), notice({ id: 'k', state: 'kept' }) ];
        expect(pending(list).map(n => n.id)).toEqual([ 'b', 'a' ]);
        expect(sortedBySoonest(pending(list)).map(n => n.id)).toEqual([ 'a', 'b' ]);
        expect(sortedBySoonest([ notice({ id: 'y', title: 'Y' }), notice({ id: 'x', title: 'X' }) ]).map(n => n.id)).toEqual([ 'x', 'y' ]);
    });
});

describe('noticesForItem', () => {
    const season = notice({ id: 's1', kind: 'season', itemId: 'season1', seriesId: 'show1', title: 'Show S01', pruneAt: days(3) });
    const season2 = notice({ id: 's2', kind: 'season', itemId: 'season2', seriesId: 'show1', title: 'Show S02', pruneAt: days(2) });
    const all = [ notice(), season, season2, notice({ id: 'gone', itemId: 'm2', state: 'kept' }) ];

    it('matches a movie and a season by their own id', () => {
        expect(noticesForItem({ Id: 'm1', Type: 'Movie' }, all).map(n => n.id)).toEqual([ 'n1' ]);
        expect(noticesForItem({ Id: 'season1', Type: 'Season' }, all).map(n => n.id)).toEqual([ 's1' ]);
    });

    it('matches an episode by its season and a series by its seasons, soonest first', () => {
        expect(noticesForItem({ Id: 'e1', Type: 'Episode', SeasonId: 'season1' }, all).map(n => n.id)).toEqual([ 's1' ]);
        expect(noticesForItem({ Id: 'show1', Type: 'Series' }, all).map(n => n.id)).toEqual([ 's2', 's1' ]);
    });

    it('ignores what is not leaving, other types and items without an id', () => {
        expect(noticesForItem({ Id: 'm2', Type: 'Movie' }, all)).toEqual([]);
        expect(noticesForItem({ Id: 'a1', Type: 'Audio' }, all)).toEqual([]);
        expect(noticesForItem({ Type: 'Movie' }, all)).toEqual([]);
        expect(noticesForItem({ Id: 'e1', Type: 'Episode' }, all)).toEqual([]);
        expect(noticesForItem({ Id: 'm1', Type: 'Movie' }, undefined)).toEqual([]);
    });
});

describe('canKeep', () => {
    it('needs the right, an open notice, and the server to agree', () => {
        expect(canKeep(notice(), true)).toBe(true);
        expect(canKeep(notice(), false)).toBe(false);
        expect(canKeep(notice({ canKeep: false }), true)).toBe(false);
        expect(canKeep(notice({ state: 'kept' }), true)).toBe(false);
    });
});

describe('displayNames', () => {
    it('names a season by its series and number, a movie by its title', () => {
        expect(displayNames(notice())).toEqual({ title: 'A Movie', seasonNumber: null });
        expect(displayNames(notice({ kind: 'season', title: 'Show S01', seriesName: 'Show', seasonNumber: 1 }))).toEqual({ title: 'Show', seasonNumber: 1 });
        expect(displayNames(notice({ kind: 'season', title: 'Show S01' }))).toEqual({ title: 'Show S01', seasonNumber: null });
    });
});

describe('keep forever', () => {
    const state = (patch: Partial<PruneKeepForeverState> = {}): PruneKeepForeverState => ({
        itemId: 'm1',
        kind: 'movie',
        enabled: true,
        kept: false,
        inherited: false,
        canChange: true,
        keptByName: null,
        keptAt: null,
        replacements: [],
        ...patch
    });

    it('offers the button on a notice only to people who may, while it is pending and not kept yet', () => {
        expect(canKeepForever(notice(), true)).toBe(true);
        expect(canKeepForever(notice(), false)).toBe(false);
        expect(canKeepForever(notice({ canKeepForever: false }), true)).toBe(false);
        expect(canKeepForever(notice({ state: 'kept' }), true)).toBe(false);
    });

    it('shows a toggle to people who may change it, a quiet label to the others when the title is kept, else nothing', () => {
        expect(keepForeverView(undefined)).toBe('hidden');
        expect(keepForeverView(state({ enabled: false }))).toBe('toggle'); // protect titles before pruning is switched on
        expect(keepForeverView(undefined)).toBe('hidden');
        expect(keepForeverView(state())).toBe('toggle');
        expect(keepForeverView(state({ kept: true }))).toBe('toggle');
        expect(keepForeverView(state({ canChange: false }))).toBe('hidden');
        expect(keepForeverView(state({ canChange: false, kept: true }))).toBe('label');
    });

    it('only reads a season kept through its series', () => {
        expect(keepForeverView(state({ kind: 'season', kept: true, inherited: true }))).toBe('label');
    });
});
