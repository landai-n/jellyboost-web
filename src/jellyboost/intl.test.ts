import { describe, expect, it } from 'vitest';

import { formatDateTimeIn } from './intl';

describe('formatDateTimeIn', () => {
    it('writes the date in the language given, not the browser one', () => {
        expect(formatDateTimeIn('2026-10-03T12:00:00', { day: 'numeric', month: 'long' }, 'fr')).toBe('3 octobre');
        expect(formatDateTimeIn('2026-10-03T12:00:00', { day: 'numeric', month: 'long' }, 'en-US')).toBe('October 3');
    });

    it('shows the date and the time by default', () => {
        expect(formatDateTimeIn(new Date(2026, 9, 3, 14, 5), undefined, 'fr-FR')).toBe('03/10/2026 14:05');
    });

    it('shows nothing for a missing or invalid date', () => {
        expect(formatDateTimeIn(null, undefined, 'fr')).toBe('');
        expect(formatDateTimeIn('not a date', undefined, 'fr')).toBe('');
    });
});
