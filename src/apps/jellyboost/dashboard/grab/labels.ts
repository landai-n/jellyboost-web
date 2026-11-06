import globalize from 'lib/globalize';

import type { GrabConnection, GrabDownloadState, GrabKind, GrabPurpose } from 'jellyboost/grab/types';

const STATE_KEYS: Record<GrabDownloadState, string> = {
    queued: 'JellyboostGrabStateQueued',
    downloading: 'JellyboostGrabStateDownloading',
    completed: 'JellyboostGrabStateCompleted',
    importing: 'JellyboostGrabStateImporting',
    imported: 'JellyboostGrabStateImported',
    rejected: 'JellyboostGrabStateRejected',
    failed: 'JellyboostGrabStateFailed',
    removed: 'JellyboostGrabStateRemoved'
};

const PURPOSE_KEYS: Record<GrabPurpose, string> = {
    missing: 'JellyboostGrabPurposeMissing',
    upgrade: 'JellyboostGrabPurposeUpgrade',
    donor: 'JellyboostGrabPurposeDonor'
};

const CONNECTION_KEYS: Record<GrabConnection, string> = {
    ok: 'JellyboostGrabConnOk',
    waiting: 'JellyboostGrabConnWaiting',
    down: 'JellyboostGrabConnDown'
};

type Tone = 'default' | 'primary' | 'success' | 'warning' | 'error';

/** A state the server may add later is shown as it comes. */
export const downloadStateLabel = (state: string): string => STATE_KEYS[state as GrabDownloadState] ? globalize.translate(STATE_KEYS[state as GrabDownloadState]) : state;

export const downloadStateTone = (state: string): Tone => {
    switch (state) {
        case 'downloading':
        case 'completed':
        case 'importing': return 'primary';
        case 'imported': return 'success';
        case 'rejected':
        case 'failed': return 'error';
        default: return 'default';
    }
};

export const purposeLabel = (purpose: string): string => PURPOSE_KEYS[purpose as GrabPurpose] ? globalize.translate(PURPOSE_KEYS[purpose as GrabPurpose]) : purpose;

export const connectionLabel = (state: string): string => CONNECTION_KEYS[state as GrabConnection] ? globalize.translate(CONNECTION_KEYS[state as GrabConnection]) : state;

export const connectionTone = (state: string): Tone => {
    if (state === 'ok') return 'success';
    return state === 'waiting' ? 'warning' : 'error';
};

export const kindLabel = (kind: GrabKind | string): string => globalize.translate(kind === 'movie' ? 'Movie' : 'Series');

/** "Name (2019)", or the name alone. */
export const titleWithYear = (name: string, year: number | null): string => year ? `${name} (${year})` : name;
