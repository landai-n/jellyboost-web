const UNITS = [ 'byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte' ] as const;

/** Decimal units, like Radarr and Sonarr show them, written the way the language writes them: 1.8 GB, 1,8 Go, 1,8 GB. */
export function formatBytesIn(bytes: number, locale: string | undefined): string {
    let value = Math.max(0, bytes);
    let unit = 0;
    while (value >= 1000 && unit < UNITS.length - 1) {
        value /= 1000;
        unit++;
    }

    const digits = value < 10 && unit > 0 ? 1 : 0;
    return new Intl.NumberFormat(locale, { style: 'unit', unit: UNITS[unit], unitDisplay: 'short', maximumFractionDigits: digits }).format(value);
}
