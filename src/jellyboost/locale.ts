import globalize from 'lib/globalize';

import { formatDateTimeIn } from './intl';

/** The Jellyfin interface language, for `Intl` and `toLocale*String`: never the browser's own (unless not known yet). */
export const uiLocale = (): string | undefined => globalize.getCurrentLocale() || undefined;

/**
 * A date (and time, by default) in the interface language; '' for a missing or invalid date.
 * @param value An ISO string or a date.
 * @param options What to show; the date and time by default.
 */
export const formatDateTime = (value: string | Date | null | undefined, options?: Intl.DateTimeFormatOptions): string =>
    formatDateTimeIn(value, options, uiLocale());
