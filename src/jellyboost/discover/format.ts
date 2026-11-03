import globalize from 'lib/globalize';

import { formatPercent } from './status';
import type { DownloadEntry, MediaType, RequestInfo, RowInfo } from './types';

/** Decimal units, like Radarr and Sonarr show them: 1.4 GB. */
export function formatBytes(bytes: number, locale?: string): string {
    const units = [ 'B', 'KB', 'MB', 'GB', 'TB' ];
    let value = Math.max(0, bytes);
    let unit = 0;
    while (value >= 1000 && unit < units.length - 1) {
        value /= 1000;
        unit++;
    }

    const digits = value < 10 && unit > 0 ? 1 : 0;
    return `${value.toLocaleString(locale, { maximumFractionDigits: digits })} ${units[unit]}`;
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
    const at = end.toLocaleString(undefined, sameDay ?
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
    const parts = [ downloadStatusLabel(entry.status), formatPercent(entry.progress) ];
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

/** "Season 2, Season 3 · Not found yet" */
export function requestLabel(request: RequestInfo): string {
    const seasons = request.seasons.map(n => globalize.translate('JellyboostSeason', n)).join(', ');
    return [ seasons, globalize.translate(REQUEST_STATE_KEYS[request.state]) ].filter(Boolean).join(' · ');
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
