import globalize from 'lib/globalize';

import { formatDateTime, uiLocale } from '../locale';

import { formatPercent, seasonSpan } from './status';
import { formatBytesIn } from './units';
import type { DownloadEntry, MediaType, RequestInfo, RowInfo } from './types';

/** Decimal units, as download managers show them, in the current UI language: 1.4 GB, 1,4 Go. */
export function formatBytes(bytes: number, locale?: string): string {
    return formatBytesIn(bytes, locale ?? uiLocale());
}

/** Minutes left until `iso`, rounded; null for a missing or invalid date. */
export function minutesUntil(iso: string | null, now = Date.now()): number | null {
    if (!iso) return null;
    const end = new Date(iso).getTime();
    return Number.isNaN(end) ? null : Math.round((end - now) / 60_000);
}

/** "1 h 32 left · around 14:04", or "almost done" when the estimate is already past. */
export function formatEta(iso: string | null, now = Date.now()): string | null {
    const mins = minutesUntil(iso, now);
    if (mins === null) return null;
    if (mins <= 0) return globalize.translate('JellyboostDlSoon');

    const hours = Math.floor(mins / 60);
    let left: string;
    if (hours >= 48) left = globalize.translate('JellyboostDlDays', Math.round(hours / 24));
    else if (hours > 0) left = globalize.translate('JellyboostDlHours', hours, String(mins % 60).padStart(2, '0'));
    else left = globalize.translate('JellyboostDlMinutes', mins);

    const end = new Date(iso!);
    const sameDay = end.toDateString() === new Date(now).toDateString();
    const at = formatDateTime(end, sameDay ?
        { hour: '2-digit', minute: '2-digit' } :
        { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    return globalize.translate('JellyboostDlEta', left, at);
}

const DOWNLOAD_STATUS_KEYS: Record<string, string> = {
    downloading: 'JellyboostDlDownloading',
    paused: 'JellyboostDlPaused',
    queued: 'JellyboostDlQueued',
    delay: 'JellyboostDlQueued',
    completed: 'JellyboostDlImporting',
    warning: 'JellyboostDlWarning',
    failed: 'JellyboostDlFailed'
};

/** downloading is "Downloading", paused "Paused"... unknown statuses are shown as they come. */
export function downloadStatusLabel(status: string): string {
    const key = DOWNLOAD_STATUS_KEYS[status];
    return key ? globalize.translate(key) : status;
}

/** "Downloading · 42 % · 1.2 GB / 2.8 GB · 12 min left · around 14:04" */
export function downloadLine(entry: DownloadEntry): string {
    const parts = [ downloadStatusLabel(entry.status), formatPercent(entry.progress, uiLocale()) ];
    if (entry.size > 0) parts.push(`${formatBytes(entry.size - entry.sizeLeft)} / ${formatBytes(entry.size)}`);
    const eta = formatEta(entry.eta);
    if (eta) parts.push(eta);
    return parts.join(' · ');
}

/** "Season 2, Season 3" for a download that covers seasons, else its title. */
export function downloadEntryLabel(entry: DownloadEntry): string {
    if (!entry.seasons.length) return entry.title ?? '';
    const seasons = entry.seasons.map(n => globalize.translate('JellyboostSeason', n)).join(', ');
    if (entry.episodes > 1) return `${seasons} · ${globalize.translate('JellyboostEpisodes', entry.episodes)}`;
    if (entry.episodes === 1) return `${seasons} · ${globalize.translate('JellyboostOneEpisode')}`;
    return seasons;
}

const REQUEST_STATE_KEYS = {
    unreleased: 'JellyboostRqUnreleased',
    searching: 'JellyboostRqSearching',
    notFound: 'JellyboostRqNotFound'
} as const;

/** "Season 3", "Season 2 and season 3", "Seasons 3 to 12", "Seasons 1, 3 and 5"; empty for none. */
export function seasonsLabel(seasons: number[]): string {
    const span = seasonSpan(seasons);
    switch (span?.kind) {
        case 'one':
            return globalize.translate('JellyboostSeason', span.season);
        case 'pair':
            return globalize.translate('JellyboostSeasonPair', span.first, span.second);
        case 'range':
            return globalize.translate('JellyboostSeasonRange', span.from, span.to);
        case 'list':
            return globalize.translate('JellyboostSeasonList', span.head.join(', '), span.last);
        default:
            return '';
    }
}

/** "Season 2 and season 3 · Not found yet" */
export function requestLabel(request: RequestInfo): string {
    return [ seasonsLabel(request.seasons), globalize.translate(REQUEST_STATE_KEYS[request.state]) ].filter(Boolean).join(' · ');
}

export const tmdbImage = (path: string | null | undefined, size: 'w300' | 'w342' | 'w780' | 'w1280'): string | undefined =>
    path ? `https://image.tmdb.org/t/p/${size}${path}` : undefined;

/** "Top 10 on Netflix", or "Top 10 on Netflix · Series" when the page or the row is one media type. */
export function rowTitle(row: RowInfo, type: MediaType | null = null): string {
    const keys: Record<RowInfo['kind'], string> = {
        top10: 'JellyboostRowTop10',
        new: 'JellyboostRowNew',
        recent: 'JellyboostRowRecent',
        popular: 'JellyboostRowPopular'
    };
    const base = globalize.translate(keys[row.kind], row.providerName);
    const only = type ?? (row.mediaType === 'all' ? null : row.mediaType);
    if (only === 'movie') return `${base} · ${globalize.translate('JellyboostMovies')}`;
    if (only === 'tv') return `${base} · ${globalize.translate('JellyboostSeries')}`;
    return base;
}

/** The head of a download panel: "Downloading · 42%", the status and the floored percent. */
export function downloadHead(entry: DownloadEntry): string {
    return `${downloadStatusLabel(entry.status)} · ${formatPercent(Math.floor(entry.progress * 100) / 100, uiLocale())}`;
}

/** The details under it: "1.2 GB of 2.8 GB · 12 min left, around 14:04". */
export function downloadDetails(entry: DownloadEntry): string {
    const parts: string[] = [];
    if (entry.size > 0) parts.push(globalize.translate('JellyboostDlOf', formatBytes(entry.size - entry.sizeLeft), formatBytes(entry.size)));
    const eta = formatEta(entry.eta);
    if (eta) parts.push(eta);
    return parts.join(' · ');
}

/** Paused and queued downloads are waiting: their bar and ring are drawn muted. */
export const isWaitingDownload = (status: string) => status === 'paused' || status === 'queued' || status === 'delay';
