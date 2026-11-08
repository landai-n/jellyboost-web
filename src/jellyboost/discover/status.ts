import type { DiscoverItem, DownloadInfo, ItemStatus, LiveInfo, RequestInfo } from './types';

/** The key the server uses in `Live.statuses`: "movie:123". */
export const itemKey = (item: Pick<DiscoverItem, 'mediaType' | 'tmdbId'>) => `${item.mediaType}:${item.tmdbId}`;

export type BadgeKind = 'available' | 'partial' | 'requested' | 'downloading' | 'stalled';

export interface Badge {
    kind: BadgeKind
    /** 0..1, only on downloading and stalled badges. */
    progress?: number
}

/** A download that needs attention (jellyboost-grab reports a failure). */
export const isStalled = (download: Pick<DownloadInfo, 'status'>) => download.status === 'warning' || download.status === 'failed';

/**
 * The badge a poster shows. A download wins over the status; missing titles have none.
 * `hideAvailable`: recommendations from the library already say they are in it.
 */
export function resolveBadge(
    status: ItemStatus,
    download: DownloadInfo | null | undefined,
    hideAvailable = false
): Badge | null {
    if (download) {
        return { kind: isStalled(download) ? 'stalled' : 'downloading', progress: clamp01(download.progress) };
    }

    if (status === 'available') return hideAvailable ? null : { kind: 'available' };
    if (status === 'partial' || status === 'requested') return { kind: status };
    return null;
}

export const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

/** "42%", "42 %" in French: floored. Callers pass the interface language (`uiLocale()`). */
export const formatPercent = (progress: number, locale: string | undefined) =>
    new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(Math.floor(clamp01(progress) * 100) / 100);

/** What the server knows right now, indexed by title key. */
export interface LiveSnapshot {
    /** Titles downloading now, in the server's order (most advanced first). */
    downloadItems: DiscoverItem[]
    downloads: Map<string, DownloadInfo>
    /** Requested titles not downloading yet, newest first. */
    requestItems: DiscoverItem[]
    requests: Map<string, RequestInfo>
    statuses: Map<string, ItemStatus>
}

export const EMPTY_SNAPSHOT: LiveSnapshot = {
    downloadItems: [],
    downloads: new Map(),
    requestItems: [],
    requests: new Map(),
    statuses: new Map()
};

const pick = <T>(data: Record<string, unknown>, name: string): T | undefined =>
    (data[name] ?? data[name.charAt(0).toUpperCase() + name.slice(1)]) as T | undefined;

/** Accepts the `Live` payload from the REST endpoint or from the socket push (either casing). */
export function normalizeLive(data: unknown): LiveInfo {
    const raw = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    return {
        downloads: pick<DiscoverItem[]>(raw, 'downloads') ?? [],
        requests: pick<DiscoverItem[]>(raw, 'requests') ?? [],
        statuses: pick<LiveInfo['statuses']>(raw, 'statuses') ?? {}
    };
}

export function toSnapshot(info: LiveInfo): LiveSnapshot {
    const statuses = new Map<string, ItemStatus>();
    for (const [status, keys] of Object.entries(info.statuses)) {
        for (const key of keys ?? []) statuses.set(key, status as ItemStatus);
    }

    return {
        downloadItems: info.downloads,
        downloads: new Map(info.downloads.filter(i => i.download).map(i => [ itemKey(i), i.download! ])),
        requestItems: info.requests,
        requests: new Map(info.requests.filter(i => i.request).map(i => [ itemKey(i), i.request! ])),
        statuses
    };
}

/**
 * A status the user just caused (a request) wins over a snapshot that was computed before it; it
 * is dropped once the server reports the title as anything but missing, or after `maxAgeMs`.
 */
export interface LocalStatus { status: ItemStatus, at: number }

export function pruneLocalStatuses(
    local: Map<string, LocalStatus>,
    snapshot: LiveSnapshot,
    now: number,
    maxAgeMs = 60_000
): void {
    for (const [ key, value ] of local) {
        if (snapshot.statuses.has(key) || now - value.at > maxAgeMs) local.delete(key);
    }
}

export function statusOf(
    key: string,
    snapshot: LiveSnapshot | null,
    local: Map<string, LocalStatus>,
    fallback: ItemStatus = 'missing'
): ItemStatus {
    return local.get(key)?.status ?? snapshot?.statuses.get(key) ?? (snapshot ? 'missing' : fallback);
}

/** An item from a (cached) page with the live status and download laid over it. */
export function withLive(
    item: DiscoverItem,
    snapshot: LiveSnapshot | null,
    local: Map<string, LocalStatus> = new Map()
): DiscoverItem {
    if (!snapshot) {
        const localStatus = local.get(itemKey(item))?.status;
        return localStatus ? { ...item, status: localStatus } : item;
    }

    const key = itemKey(item);
    return {
        ...item,
        status: statusOf(key, snapshot, local, item.status),
        download: snapshot.downloads.get(key) ?? null,
        request: snapshot.requests.get(key) ?? item.request ?? null
    };
}

/** The seasons that can still be requested: whole seasons missing, or partly there. */
export const isRequestableSeason = (status: ItemStatus) => status === 'missing' || status === 'partial';

/** How a set of seasons is said: one, two, a run ("3 to 12") or a list ("1, 3 and 5"). */
export type SeasonSpan =
    | { kind: 'one', season: number }
    | { kind: 'pair', first: number, second: number }
    | { kind: 'range', from: number, to: number }
    | { kind: 'list', head: number[], last: number };

export function seasonSpan(seasons: number[]): SeasonSpan | null {
    const sorted = [ ...new Set(seasons) ].sort((a, b) => a - b);
    if (!sorted.length) return null;
    if (sorted.length === 1) return { kind: 'one', season: sorted[0] };
    if (sorted.length === 2) return { kind: 'pair', first: sorted[0], second: sorted[1] };
    const from = sorted[0];
    const to = sorted[sorted.length - 1];
    if (to - from === sorted.length - 1) return { kind: 'range', from, to };
    return { kind: 'list', head: sorted.slice(0, -1), last: to };
}
