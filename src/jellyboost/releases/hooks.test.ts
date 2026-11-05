import { describe, expect, it, vi } from 'vitest';

import { ReleasesApiError } from './api';
import { isUnavailable, QUERY_KEY } from './hooks';

vi.mock('./client', () => ({ releasesApi: {} }));

describe('isUnavailable', () => {
    it('treats "not allowed", "no such item" and "jellyboost-grab not usable" as the feature being absent', () => {
        for (const status of [ 401, 403, 404, 503 ]) {
            expect(isUnavailable(new ReleasesApiError(status, undefined, 'x'))).toBe(true);
        }
    });

    it('does not hide real failures or foreign errors', () => {
        expect(isUnavailable(new ReleasesApiError(500, undefined, 'x'))).toBe(false);
        expect(isUnavailable(new Error('network'))).toBe(false);
        expect(isUnavailable(null)).toBe(false);
    });

    it('has its own query namespace', () => {
        expect(QUERY_KEY).toBe('JellyboostReleases');
    });
});
