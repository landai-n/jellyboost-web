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

const CONNECTION_KEYS: Record<GrabConnection | 'off', string> = {
    ok: 'JellyboostGrabConnOk',
    waiting: 'JellyboostGrabConnWaiting',
    down: 'JellyboostGrabConnDown',
    off: 'JellyboostGrabConnOff'
};

/** Why grab runs with less than all its parts (`health.degraded`), for people; an unknown reason as it is. */
const DEGRADED_KEYS: Record<string, string> = {
    // eslint-disable-next-line sonarjs/no-hardcoded-passwords -- grab's reason name, not a secret
    'deluge-password': 'JellyboostGrabDegradedDelugePassword',
    'downloads-folder': 'JellyboostGrabDegradedDownloadsFolder'
};

export const degradedLabel = (reason: string): string => DEGRADED_KEYS[reason] ? globalize.translate(DEGRADED_KEYS[reason]) : reason;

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

export const connectionLabel = (state: string): string => {
    const key = CONNECTION_KEYS[state as GrabConnection | 'off'];
    return key ? globalize.translate(key) : state;
};

export const connectionTone = (state: string): Tone => {
    if (state === 'ok') return 'success';
    if (state === 'off') return 'default';
    return state === 'waiting' ? 'warning' : 'error';
};

export const kindLabel = (kind: GrabKind | string): string => globalize.translate(kind === 'movie' ? 'Movie' : 'Series');

/** "Name (2019)", or the name alone. */
export const titleWithYear = (name: string, year: number | null): string => year ? `${name} (${year})` : name;
