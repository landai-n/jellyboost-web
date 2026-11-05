import { describe, expect, it } from 'vitest';

import { blockedKey, noteKey, reasonKey, stateKey } from './labels';

describe('labels', () => {
    it('words the reasons a title is left alone or withdrawn', () => {
        expect(reasonKey('space-recovered')).toBe('JellyboostPruneReasonSpaceRecovered');
        expect(reasonKey('disabled')).toBe('JellyboostPruneReasonDisabled');
        expect(reasonKey('favorite-series')).toBe('JellyboostPruneReasonFavorite');
        expect(reasonKey('job-active')).toBe('JellyboostPruneReasonMoving');
        expect(reasonKey('something-new')).toBeNull();
        expect(reasonKey(null)).toBeNull();
    });

    it('words the states', () => {
        expect(stateKey('pruned')).toBe('JellyboostPruneStatePruned');
        expect(stateKey('cancelled-by-system')).toBe('JellyboostPruneStateWithdrawn');
    });

    it('words what blocks a run', () => {
        expect(blockedKey('scan-running')).toBe('JellyboostPruneBlockedScan');
        expect(blockedKey('library-unavailable')).toBe('JellyboostPruneBlockedLibrary');
        expect(blockedKey('space-unknown')).toBe('JellyboostPruneBlockedSpace');
        expect(blockedKey(null)).toBeNull();
        expect(blockedKey('other')).toBeNull();
    });

    it('words the note of a postponed title', () => {
        expect(noteKey('grab-unreachable')).toBe('JellyboostPruneReasonGrab');
        expect(noteKey('arr-unreachable')).toBe('JellyboostPruneReasonGrab');
        expect(noteKey('daily-limit')).toBe('JellyboostPruneReasonDailyLimit');
        expect(noteKey(null)).toBeNull();
    });
});
