/** Decimal units, like Radarr and Sonarr show them: 1.4 GB, or 1,4 Go in French (as the original Discoverr did). */
export function formatBytesIn(bytes: number, locale: string | undefined): string {
    const french = (locale ?? '').toLowerCase().startsWith('fr');
    const units = french ? [ 'o', 'Ko', 'Mo', 'Go', 'To' ] : [ 'B', 'KB', 'MB', 'GB', 'TB' ];
    let value = Math.max(0, bytes);
    let unit = 0;
    while (value >= 1000 && unit < units.length - 1) {
        value /= 1000;
        unit++;
    }

    const digits = value < 10 && unit > 0 ? 1 : 0;
    return `${value.toLocaleString(locale, { maximumFractionDigits: digits })} ${units[unit]}`;
}
