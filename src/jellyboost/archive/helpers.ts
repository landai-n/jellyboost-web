import type { ArchiveJob, ArchiveStatus, ArchiveWaitingForSpace, FileTierState, JobState, PolicyItem, TierSummary } from './types';

/** Used space of a volume as a share of its size, 0..1. */
export function usedFraction(totalBytes: number, freeBytes: number): number {
    if (Number.isNaN(totalBytes) || totalBytes <= 0) return 0;
    return Math.min(1, Math.max(0, (totalBytes - freeBytes) / totalBytes));
}

/**
 * Where the "keep this much free" margin sits on a bar of used space, 0..1: the bar crosses it when free space
 * drops under the margin. Null when there is no margin or the volume is smaller than it.
 */
export function marginPosition(totalBytes: number, marginGB: number): number | null {
    if (Number.isNaN(totalBytes) || totalBytes <= 0 || Number.isNaN(marginGB) || marginGB <= 0) return null;
    const margin = marginGB * 1_000_000_000;
    if (margin >= totalBytes) return null;
    return 1 - margin / totalBytes;
}

export type DiskLevel = 'ok' | 'warn' | 'full';

/** Under the margin = full; under twice the margin = warn. Without a margin: warn at 90 % used, full at 98 %. */
export function diskLevel(totalBytes: number, freeBytes: number, marginGB: number): DiskLevel {
    if (Number.isNaN(totalBytes) || totalBytes <= 0) return 'ok';
    if (marginGB > 0) {
        const margin = marginGB * 1_000_000_000;
        if (freeBytes < margin) return 'full';
        return freeBytes < margin * 2 ? 'warn' : 'ok';
    }

    const used = usedFraction(totalBytes, freeBytes);
    if (used >= 0.98) return 'full';
    return used >= 0.9 ? 'warn' : 'ok';
}

/** Share of a job done, 0..1. */
export function jobFraction(job: Pick<ArchiveJob, 'bytesDone' | 'bytesTotal' | 'state'>): number {
    if (job.state === 'done') return 1;
    if (Number.isNaN(job.bytesTotal) || job.bytesTotal <= 0) return 0;
    return Math.min(1, Math.max(0, job.bytesDone / job.bytesTotal));
}

export interface ProgressSample {
    jobId: string
    bytes: number
    /** ms, from `Date.now()` or `dataUpdatedAt` */
    at: number
}

/** Samples older than this are dropped: the speed is the average over the last half minute. */
export const SPEED_WINDOW_MS = 30_000;

/**
 * Adds the latest poll to the samples of the current job. A new job, or bytes going backwards (a retry restarted the
 * copy), starts over. A repeated timestamp is ignored.
 */
export function addSample(samples: ProgressSample[], next: ProgressSample | null): ProgressSample[] {
    if (!next) return [];
    const last = samples.at(-1);
    if (!last || last.jobId !== next.jobId || next.bytes < last.bytes) return [ next ];
    if (next.at <= last.at) return samples;

    return [ ...samples, next ].filter(s => next.at - s.at <= SPEED_WINDOW_MS);
}

/** Bytes per second over the samples, null with fewer than two samples or no progress. */
export function speedBps(samples: ProgressSample[]): number | null {
    if (samples.length < 2) return null;
    const first = samples[0];
    const last = samples[samples.length - 1];
    const seconds = (last.at - first.at) / 1000;
    const bytes = last.bytes - first.bytes;
    if (seconds <= 0 || bytes <= 0) return null;
    return bytes / seconds;
}

/** Seconds left at `bps`, null when unknown. */
export function etaSeconds(job: Pick<ArchiveJob, 'bytesDone' | 'bytesTotal'>, bps: number | null): number | null {
    if (!bps || job.bytesTotal <= job.bytesDone) return null;
    return Math.ceil((job.bytesTotal - job.bytesDone) / bps);
}

/** 45 s, 12 min, 1 h 05, 2 d 3 h: the same in English and French. */
export function formatDuration(totalSeconds: number): string {
    const s = Math.max(0, Math.round(totalSeconds));
    if (s < 60) return `${s} s`;
    const min = Math.round(s / 60);
    if (min < 60) return `${min} min`;
    const h = Math.floor(min / 60);
    if (h < 48) return `${h} h ${String(min % 60).padStart(2, '0')}`;
    return `${Math.floor(h / 24)} d ${h % 24} h`;
}

const CANCELLABLE: readonly string[] = [ 'queued', 'running', 'paused' ];

/** Jobs that have not ended can be cancelled (the server answers 409 for the others). */
export function canCancel(job: Pick<ArchiveJob, 'state'>): boolean {
    return CANCELLABLE.includes(job.state);
}

/** What the job's kind means for the re-POST that resolves a conflict. */
export function jobKind(job: Pick<ArchiveJob, 'kind'>): 'archive' | 'restore' {
    return job.kind.toLowerCase() === 'restore' ? 'restore' : 'archive';
}

export function isJobState(value: string): value is JobState {
    return [ 'queued', 'running', 'paused', 'done', 'cancelled', 'failed' ].includes(value);
}

/** Files that are neither in STS nor in LTS: a copy is under way or a source is being cleaned. */
export function movingFiles(fileStates: Record<string, number>): number {
    return (Object.entries(fileStates) as [ FileTierState, number ][])
        .filter(([ state ]) => state !== 'STS' && state !== 'LTS')
        .reduce((sum, [ , n ]) => sum + n, 0);
}

/** Archive is pointless when everything is in LTS already; restore when everything is in STS; neither while files move. */
export function allowedActions(summary: string): { archive: boolean, restore: boolean } {
    const s = summary as TierSummary;
    return { archive: s === 'STS' || s === 'MIXED', restore: s === 'LTS' || s === 'MIXED' };
}

/** More files than this in a season, and the move is confirmed first. */
export const CONFIRM_SEASON_FILES = 10;

/** A series always asks before moving; a season only when it has many files. */
export function needsConfirmation(type: string, fileCount: number): boolean {
    return type === 'Series' || (type === 'Season' && fileCount > CONFIRM_SEASON_FILES);
}

/** The `types` an item picker looks for. */
export const PICKER_TYPES = [ 'Movie', 'Series', 'Season' ] as const;

/** Whole days from `iso` to `now`; null for a missing or invalid date. */
export function daysSince(iso: string | null, now = Date.now()): number | null {
    if (!iso) return null;
    const t = new Date(iso).getTime();
    return Number.isNaN(t) ? null : Math.max(0, Math.floor((now - t) / 86_400_000));
}

/** The latest of the dates that count as "somebody used it" (a play, a read from the archive); null if none. */
export function lastActivity(item: Pick<PolicyItem, 'lastPlayedAt' | 'lastAccessAt'>): string | null {
    const times = [ item.lastPlayedAt, item.lastAccessAt ].filter((d): d is string => !!d && !Number.isNaN(new Date(d).getTime()));
    if (!times.length) return null;
    return [ ...times ].sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];
}

/** A queued job held back because the archive disk has no room (it has not failed, and retries by itself). */
export function isWaitingForSpace(job: Pick<ArchiveJob, 'state' | 'deferReason'>): boolean {
    return job.state === 'queued' && (job.deferReason === 'lts-space' || job.deferReason === 'sts-space');
}

/** What the "archive disk is full" banner says, or null when nothing waits for room or the disk has enough now. */
export function ltsFullBanner(status: Pick<ArchiveStatus, 'ltsFull' | 'waitingForSpace'>): (ArchiveWaitingForSpace & { freeBytes: number }) | null {
    const waiting = status.waitingForSpace;
    if (!status.ltsFull || !waiting || waiting.jobs <= 0 || typeof waiting.freeBytes !== 'number') return null;
    return { ...waiting, freeBytes: waiting.freeBytes };
}

/** Reads the policy detail of an lts-full title, "bytes needed/bytes available". */
export function parseLtsFullDetail(detail: string | null): { needed: number, available: number } | null {
    const match = /^(\d+)\/(\d+)$/.exec(detail ?? '');
    return match ? { needed: Number(match[1]), available: Number(match[2]) } : null;
}
