import { describe, expect, it } from 'vitest';

import { canRunMigration, canSimulateMigration, countWarnings, filterTitles, migrationSucceeded, statusCounts, WARNINGS_FILTER } from './migration';
import type { MigrationReport, MigrationTitle } from './types';

const title = (key: string, status: string, warnings: string[] = []): MigrationTitle =>
    ({ key, kind: 'movie', status, reason: null, files: 1, items: 1, bytes: 10, match: null, warnings });

const titles = [ title('a', 'would-migrate'), title('b', 'failed'), title('c', 'skipped', [ 'x' ]), title('d', 'would-migrate'), title('e', 'weird') ];

describe('migration report helpers', () => {
    it('counts titles per status in display order', () => {
        expect(statusCounts(titles)).toEqual([
            { status: 'would-migrate', count: 2 },
            { status: 'skipped', count: 1 },
            { status: 'failed', count: 1 },
            { status: 'weird', count: 1 }
        ]);
    });

    it('filters by status or warnings, failures first', () => {
        expect(filterTitles(titles, 'would-migrate').map(t => t.key)).toEqual([ 'a', 'd' ]);
        expect(filterTitles(titles, WARNINGS_FILTER).map(t => t.key)).toEqual([ 'c' ]);
        expect(filterTitles(titles, '').map(t => t.key)).toEqual([ 'b', 'a', 'c', 'd', 'e' ]);
        expect(countWarnings(titles)).toBe(1);
    });

    it('allows the real run only after a dry run, with a saved path and archiving on', () => {
        const ok = { archiveEnabled: true, savedDatabasePath: '/db/archiverr.db', dirty: false, dryRunDone: true };
        expect(canRunMigration(ok)).toBe(true);
        expect(canRunMigration({ ...ok, dryRunDone: false })).toBe(false);
        expect(canRunMigration({ ...ok, savedDatabasePath: ' ' })).toBe(false);
        expect(canRunMigration({ ...ok, archiveEnabled: false })).toBe(false);
        expect(canRunMigration({ ...ok, dirty: true })).toBe(false);
        expect(canSimulateMigration({ archiveEnabled: true, savedDatabasePath: '/x', dirty: false })).toBe(true);
        expect(canSimulateMigration({ archiveEnabled: true, savedDatabasePath: '', dirty: false })).toBe(false);
    });

    it('judges a run', () => {
        expect(migrationSucceeded({ ran: true, failed: 0 } as MigrationReport)).toBe(true);
        expect(migrationSucceeded({ ran: true, failed: 2 } as MigrationReport)).toBe(false);
        expect(migrationSucceeded({ ran: false, failed: 0 } as MigrationReport)).toBe(false);
    });
});
