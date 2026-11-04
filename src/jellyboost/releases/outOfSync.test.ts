import { describe, expect, it, vi } from 'vitest';

import { ReleasesApiError } from './api';
import { canReportOutOfSync, outOfSyncMessage, reportOutOfSync } from './outOfSync';

describe('canReportOutOfSync', () => {
    it('offers it for a movie or an episode being played', () => {
        expect(canReportOutOfSync({ Id: 'a', Type: 'Movie', MediaType: 'Video' })).toBe(true);
        expect(canReportOutOfSync({ Id: 'a', Type: 'Episode', MediaType: 'Video' })).toBe(true);
        expect(canReportOutOfSync({ Id: 'a', Type: 'TvChannel', MediaType: 'Video' })).toBe(false);
        expect(canReportOutOfSync({ Id: 'a', Type: 'Audio', MediaType: 'Audio' })).toBe(false);
        expect(canReportOutOfSync({ Type: 'Movie', MediaType: 'Video' })).toBe(false);
        expect(canReportOutOfSync(null)).toBe(false);
    });
});

describe('outOfSyncMessage', () => {
    it('says what happened', () => {
        expect(outOfSyncMessage({ reverted: [{ kind: 'subs', status: 'reverted' }] }).key).toBe('JellyboostOutOfSyncReverted');
        expect(outOfSyncMessage({ reverted: [{ kind: 'subs', status: 'reverted' }, { kind: 'dub', status: 'reverting' }] }).key)
            .toBe('JellyboostOutOfSyncReverting');
        expect(outOfSyncMessage({ reverted: [{ kind: 'dub', status: 'no-backup' }] }).key).toBe('JellyboostOutOfSyncNothing');
        expect(outOfSyncMessage(new ReleasesApiError(404, 'nothing-to-undo', 'x')).key).toBe('JellyboostOutOfSyncNothing');
        expect(outOfSyncMessage(new ReleasesApiError(503, 'unreachable', 'x')).key).toBe('JellyboostOutOfSyncFailed');
        expect(outOfSyncMessage(new Error('boom')).key).toBe('JellyboostOutOfSyncFailed');
    });
});

describe('reportOutOfSync', () => {
    it('calls the API for the item and never throws', async () => {
        const outOfSync = vi.fn(async () => ({ reverted: [{ kind: 'dub', status: 'reverting' }] }));
        await expect(reportOutOfSync({ outOfSync }, 'i1')).resolves.toEqual({ key: 'JellyboostOutOfSyncReverting', args: [] });
        expect(outOfSync).toHaveBeenCalledWith('i1');
        const failing = vi.fn(async () => {
            throw new ReleasesApiError(404, 'nothing-to-undo', 'Nothing was added to this file.');
        });
        await expect(reportOutOfSync({ outOfSync: failing }, 'i1')).resolves.toMatchObject({ key: 'JellyboostOutOfSyncNothing' });
    });
});
