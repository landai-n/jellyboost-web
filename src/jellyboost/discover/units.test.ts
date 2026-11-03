import { describe, expect, it } from 'vitest';

import { formatBytesIn } from './units';

describe('formatBytesIn', () => {
    it('uses decimal units in English', () => {
        expect(formatBytesIn(1_800_000_000, 'en-US')).toBe('1.8 GB');
        expect(formatBytesIn(512, 'en-US')).toBe('512 B');
    });

    it('uses French units in French, like the original Discoverr', () => {
        expect(formatBytesIn(1_800_000_000, 'fr')).toBe('1,8 Go');
        expect(formatBytesIn(4_200_000_000, 'fr-FR')).toBe('4,2 Go');
        expect(formatBytesIn(950_000_000, 'fr')).toBe('950 Mo');
    });
});
