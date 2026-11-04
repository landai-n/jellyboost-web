import { describe, expect, it } from 'vitest';

import { formatBytesIn } from './units';

// Intl separates the number and the unit with a no-break space in some languages
const plain = (s: string) => s.replace(/\s/g, ' ');

describe('formatBytesIn', () => {
    it('uses decimal units in English', () => {
        expect(plain(formatBytesIn(1_800_000_000, 'en-US'))).toBe('1.8 GB');
        expect(plain(formatBytesIn(12_345_000_000, 'en-US'))).toBe('12 GB');
        expect(plain(formatBytesIn(2_500_000_000_000, 'en-US'))).toBe('2.5 TB');
        expect(plain(formatBytesIn(512, 'en-US'))).toBe('512 byte');
    });

    it('uses the French units in French, like the original Discoverr', () => {
        expect(plain(formatBytesIn(1_800_000_000, 'fr'))).toBe('1,8 Go');
        expect(plain(formatBytesIn(4_200_000_000, 'fr-FR'))).toBe('4,2 Go');
        expect(plain(formatBytesIn(950_000_000, 'fr'))).toBe('950 Mo');
        expect(plain(formatBytesIn(512, 'fr'))).toBe('512 o');
    });

    it('follows other languages too', () => {
        expect(plain(formatBytesIn(1_800_000_000, 'de'))).toBe('1,8 GB');
    });

    it('never goes negative', () => {
        expect(plain(formatBytesIn(-5, 'en-US'))).toBe('0 byte');
    });
});
