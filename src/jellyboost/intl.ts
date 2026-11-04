/** Formatting with an explicit language. No `lib/globalize` here, so the tests can import it; see `locale.ts`. */

/**
 * A date (and time, by default) in `locale`; '' for a missing or invalid date.
 * @param value An ISO string or a date.
 * @param options What to show; the date and time by default.
 * @param locale The language; undefined is the browser's, so callers pass the interface language.
 */
export function formatDateTimeIn(
    value: string | Date | null | undefined,
    options: Intl.DateTimeFormatOptions | undefined,
    locale: string | undefined
): string {
    if (!value) return '';
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(locale, options ?? { dateStyle: 'short', timeStyle: 'short' });
}
