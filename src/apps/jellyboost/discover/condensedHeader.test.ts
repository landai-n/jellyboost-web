import { describe, expect, it } from 'vitest';

import { nextCondensed } from './condensedHeader';

describe('condensed header', () => {
    it('hides on the way down and comes back on the way up', () => {
        expect(nextCondensed(400, 300)).toBe(true);
        expect(nextCondensed(300, 400)).toBe(false);
    });

    it('always shows near the top', () => {
        expect(nextCondensed(30, 10)).toBe(false);
    });

    it('ignores a jitter', () => {
        expect(nextCondensed(403, 400)).toBeNull();
        expect(nextCondensed(397, 400)).toBeNull();
    });
});
