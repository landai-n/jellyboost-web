import globalize from 'lib/globalize';

import { isWaitingForSpace, parseLtsFullDetail } from 'jellyboost/archive/helpers';
import { formatBytes } from 'jellyboost/discover/format';
import type { ArchiveJob } from 'jellyboost/archive/types';

const STATE_KEYS: Record<string, string> = {
    queued: 'JellyboostArchiveJobQueued',
    running: 'JellyboostArchiveJobRunning',
    paused: 'JellyboostArchiveJobPaused',
    done: 'JellyboostArchiveJobDone',
    cancelled: 'JellyboostArchiveJobCancelled',
    failed: 'JellyboostArchiveJobFailed'
};

const ORIGIN_KEYS: Record<string, string> = {
    manual: 'JellyboostArchiveOriginManual',
    policy: 'JellyboostArchiveOriginPolicy',
    favorite: 'JellyboostArchiveOriginFavorite',
    prefetch: 'JellyboostArchiveOriginPrefetch',
    playback: 'JellyboostArchiveOriginPlayback'
};

const TIER_KEYS: Record<string, string> = Object.fromEntries([
    [ 'STS', 'JellyboostArchiveTierSts' ],
    [ 'LTS', 'JellyboostArchiveTierLts' ],
    [ 'MIXED', 'JellyboostArchiveTierMixed' ],
    [ 'MOVING', 'JellyboostArchiveTierMoving' ],
    [ 'ARCHIVING', 'JellyboostArchiveTierArchiving' ],
    [ 'LTS_DRAINING', 'JellyboostArchiveTierLtsDraining' ],
    [ 'RESTORING', 'JellyboostArchiveTierRestoring' ],
    [ 'STS_DRAINING', 'JellyboostArchiveTierStsDraining' ]
]);

const POLICY_REASON_KEYS: Record<string, string> = {
    'never-played': 'JellyboostArchiveReasonNeverPlayed',
    'idle': 'JellyboostArchiveReasonIdle',
    'moving': 'JellyboostArchiveReasonMoving',
    'job-active': 'JellyboostArchiveReasonJobActive',
    'favorite': 'JellyboostArchiveReasonFavorite',
    'favorite-season': 'JellyboostArchiveReasonFavoriteSeason',
    'favorite-series': 'JellyboostArchiveReasonFavoriteSeries',
    'in-progress': 'JellyboostArchiveReasonInProgress',
    'next-up': 'JellyboostArchiveReasonNextUp',
    'request': 'JellyboostArchiveReasonRequest',
    'too-new': 'JellyboostArchiveReasonTooNew',
    'recently-played': 'JellyboostArchiveReasonRecentlyPlayed',
    'recently-accessed': 'JellyboostArchiveReasonRecentlyAccessed',
    'free-space-ok': 'JellyboostArchiveReasonFreeSpaceOk',
    'free-space-unknown': 'JellyboostArchiveReasonFreeSpaceUnknown',
    'lts-full': 'JellyboostArchiveReasonLtsFull',
    'lts-space-unknown': 'JellyboostArchiveReasonLtsSpaceUnknown'
};

const lookup = (map: Record<string, string>, value: string) => map[value] ? globalize.translate(map[value]) : value;

export const stateLabel = (state: string) => lookup(STATE_KEYS, state.toLowerCase());
/** The state of a job as an administrator reads it: a queued job that waits for disk room says so instead of "queued". */
export const jobStateLabel = (job: Pick<ArchiveJob, 'state' | 'deferReason'>) =>
    isWaitingForSpace(job) ? globalize.translate('JellyboostArchiveJobWaitingSpace') : stateLabel(job.state);
export const jobStateTone = (job: Pick<ArchiveJob, 'state' | 'deferReason'>): Tone =>
    isWaitingForSpace(job) ? 'warning' : stateTone(job.state);
export const originLabel = (value: string) => lookup(ORIGIN_KEYS, value.toLowerCase());
export const tierLabel = (tier: string) => lookup(TIER_KEYS, tier.toUpperCase());
/** Why the policy archives a title or leaves it alone; `detail` is days (idle, too-new, recently-*) or a user name (request). */
export const policyReasonLabel = (reason: string, detail: string | null) => {
    const label = lookup(POLICY_REASON_KEYS, reason);
    const space = reason === 'lts-full' ? parseLtsFullDetail(detail) : null;
    if (space) return globalize.translate('JellyboostArchiveReasonLtsFullDetail', label, formatBytes(space.needed), formatBytes(space.available));
    if (!detail) return label;
    return [ 'idle', 'too-new', 'recently-played', 'recently-accessed' ].includes(reason) ?
        globalize.translate('JellyboostArchiveReasonDays', label, detail) :
        `${label} (${detail})`;
};

export const kindLabel = (kind: string) => globalize.translate(
    kind.toLowerCase() === 'restore' ? 'JellyboostArchiveRestore' : 'JellyboostArchiveArchive'
);

export type Tone = 'default' | 'primary' | 'success' | 'warning' | 'error';

export const stateTone = (state: string): Tone => {
    switch (state.toLowerCase()) {
        case 'running': return 'primary';
        case 'done': return 'success';
        case 'paused': return 'warning';
        case 'failed': return 'error';
        default: return 'default';
    }
};

export const tierTone = (tier: string): Tone => {
    switch (tier.toUpperCase()) {
        case 'LTS': return 'primary';
        case 'MIXED': return 'warning';
        case 'MOVING': return 'warning';
        default: return 'default';
    }
};

const MIGRATION_KEYS: Record<string, string> = {
    'migrated': 'JellyboostArchiveMigMigrated',
    'would-migrate': 'JellyboostArchiveMigWould',
    'already-migrated': 'JellyboostArchiveMigAlready',
    'skipped': 'JellyboostArchiveMigSkipped',
    'failed': 'JellyboostArchiveMigFailed'
};

const MIGRATION_PHASE_KEYS: Record<string, string> = {
    'reading': 'JellyboostArchiveMigPhaseReading',
    'listing': 'JellyboostArchiveMigPhaseListing',
    'migrating': 'JellyboostArchiveMigPhaseMigrating',
    'probing': 'JellyboostArchiveMigPhaseProbing',
    'cleaning': 'JellyboostArchiveMigPhaseCleaning'
};

export const migrationPhaseLabel = (phase: string) => lookup(MIGRATION_PHASE_KEYS, phase);

export const migrationStatusLabel = (status: string) => lookup(MIGRATION_KEYS, status);

export const migrationTone = (status: string): Tone => {
    switch (status) {
        case 'migrated': return 'success';
        case 'would-migrate': return 'primary';
        case 'skipped': return 'warning';
        case 'failed': return 'error';
        default: return 'default';
    }
};
