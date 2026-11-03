import { type MigrationReport, type MigrationTitle, TITLE_STATUSES } from './types';

/** The filter value that keeps the titles carrying warnings. */
export const WARNINGS_FILTER = 'warnings';

/** Titles per status, in display order (statuses the report has none of are left out). */
export function statusCounts(titles: MigrationTitle[]): { status: string, count: number }[] {
    const counts = new Map<string, number>();
    for (const t of titles) counts.set(t.status, (counts.get(t.status) ?? 0) + 1);
    const known = TITLE_STATUSES.filter(s => counts.has(s));
    const other = [ ...counts.keys() ].filter(s => !(TITLE_STATUSES as readonly string[]).includes(s));
    return [ ...known, ...other ].map(status => ({ status, count: counts.get(status) ?? 0 }));
}

/** `filter`: empty = all, a status, or WARNINGS_FILTER. Failed titles come first, then the report's order. */
export function filterTitles(titles: MigrationTitle[], filter: string): MigrationTitle[] {
    const kept = titles.filter(t => {
        if (!filter) return true;
        return filter === WARNINGS_FILTER ? t.warnings.length > 0 : t.status === filter;
    });
    return [ ...kept.filter(t => t.status === 'failed'), ...kept.filter(t => t.status !== 'failed') ];
}

export const countWarnings = (titles: MigrationTitle[]) => titles.filter(t => t.warnings.length > 0).length;

/** A real run is allowed once a dry run came back in this page session, and ran. */
export function canRunMigration(opts: { archiveEnabled: boolean, savedDatabasePath: string, dirty: boolean, dryRunDone: boolean }): boolean {
    return opts.archiveEnabled && opts.savedDatabasePath.trim() !== '' && !opts.dirty && opts.dryRunDone;
}

/** A dry run needs the same, without the earlier dry run. */
export const canSimulateMigration = (opts: { archiveEnabled: boolean, savedDatabasePath: string, dirty: boolean }) =>
    canRunMigration({ ...opts, dryRunDone: true });

/** Did the run do its job: it ran and nothing failed. */
export const migrationSucceeded = (report: MigrationReport) => report.ran && report.failed === 0;
