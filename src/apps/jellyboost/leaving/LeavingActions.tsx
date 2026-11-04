import AllInclusive from '@mui/icons-material/AllInclusive';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Snackbar from '@mui/material/Snackbar';
import Typography from '@mui/material/Typography';
import React, { type FC, type ReactNode, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { useKeepNotice, useRemoveKeepForever, useSetKeepForever, useUndoKeep } from 'jellyboost/prune/hooks';
import { canKeep, canKeepForever, countdownKey, daysLeft, displayNames } from 'jellyboost/prune/notices';
import type { PruneNotice } from 'jellyboost/prune/types';

import './leaving.scss';

/** "Leaves in 5 days" / "Leaves tomorrow" / "Leaves today". */
export const countdownText = (notice: PruneNotice): string => {
    const { key, count } = countdownKey(daysLeft(notice.pruneAt));
    return count === null ? globalize.translate(key) : globalize.translate(key, count);
};

/** The countdown as a small label (on a card, in a list). */
export const LeavingBadge: FC<{ notice: PruneNotice }> = ({ notice }) => (
    <span className='jellyboost-leaving-badge'>{countdownText(notice)}</span>
);

interface KeepButtonProps {
    notice: PruneNotice
    /** Whether this person may keep titles (the server decides again). */
    userMayKeep: boolean
    onKeep: (notice: PruneNotice) => void
    busy: boolean
    size?: 'small' | 'medium'
}

/** The "Keep it" button: nothing for people who may not keep. The one button of the cards and of the details page. */
export const KeepButton: FC<KeepButtonProps> = ({ notice, userMayKeep, onKeep, busy, size = 'small' }) => {
    const onClick = useCallback(() => onKeep(notice), [ notice, onKeep ]);
    if (!canKeep(notice, userMayKeep)) return null;

    return (
        <Button variant='outlined' size={size} onClick={onClick} disabled={busy} className='jellyboost-keep-button'>
            {globalize.translate(busy ? 'JellyboostKeepItBusy' : 'JellyboostKeepIt')}
        </Button>
    );
};

interface KeepForeverButtonProps {
    notice: PruneNotice
    userMayKeep: boolean
    onKeepForever: (notice: PruneNotice) => void
    busy: boolean
    size?: 'small' | 'medium'
}

/** The infinity icon next to "Keep it": the title is never removed. Nothing for people who may not keep. */
export const KeepForeverButton: FC<KeepForeverButtonProps> = ({ notice, userMayKeep, onKeepForever, busy, size = 'small' }) => {
    const onClick = useCallback(() => onKeepForever(notice), [ notice, onKeepForever ]);
    if (!canKeepForever(notice, userMayKeep)) return null;

    const label = globalize.translate('JellyboostKeepForever');
    return (
        <IconButton size={size} onClick={onClick} disabled={busy} title={label} aria-label={label} className='jellyboost-keepforever-button'>
            <AllInclusive fontSize='inherit' />
        </IconButton>
    );
};

/**
 * Keeping a title with an undo for a misclick. The place that shows the notices renders `snackbar` once; the buttons call
 * `keep`. Shared by the home row and the details page, so both behave the same.
 */
export function useKeepWithUndo(): {
    keep: (notice: PruneNotice) => void
    keepForever: (notice: PruneNotice) => void
    isBusy: (notice: PruneNotice) => boolean
    snackbar: ReactNode
} {
    const keepNotice = useKeepNotice();
    const undoKeep = useUndoKeep();
    const setForever = useSetKeepForever();
    const removeForever = useRemoveKeepForever();
    // `forever`: what undo releases is the title itself, not a notice
    const [ message, setMessage ] = useState<{ id: string, text: string, undo: boolean, forever?: boolean } | null>(null);

    const keep = useCallback((notice: PruneNotice) => {
        keepNotice.mutate(notice.id, {
            onSuccess: result => setMessage({ id: result.kept.id, text: globalize.translate('JellyboostLeavingKept', displayNames(notice).title), undo: true }),
            onError: () => setMessage({ id: notice.id, text: globalize.translate('JellyboostLeavingKeepFailed'), undo: false })
        });
    }, [ keepNotice ]);

    const keepForever = useCallback((notice: PruneNotice) => {
        setForever.mutate(notice.itemId, {
            onSuccess: () => setMessage({ id: notice.itemId, text: globalize.translate('JellyboostKeepForeverDone', displayNames(notice).title), undo: true, forever: true }),
            onError: () => setMessage({ id: notice.id, text: globalize.translate('JellyboostKeepForeverFailed'), undo: false })
        });
    }, [ setForever ]);

    const undo = useCallback(() => {
        if (message?.forever) removeForever.mutate(message.id);
        else if (message) undoKeep.mutate(message.id);
        setMessage(null);
    }, [ message, undoKeep, removeForever ]);
    const close = useCallback(() => setMessage(null), []);

    const action = message?.undo ? (
        <Button color='inherit' size='small' onClick={undo}>{globalize.translate('JellyboostLeavingUndo')}</Button>
    ) : undefined;

    const snackbar = (
        <Snackbar
            open={!!message}
            autoHideDuration={10_000}
            onClose={close}
            message={<Typography variant='body2'>{message?.text}</Typography>}
            action={action}
        />
    );

    let busyId: string | null = null;
    if (keepNotice.isPending) busyId = keepNotice.variables;
    else if (setForever.isPending) busyId = setForever.variables;
    const isBusy = (notice: PruneNotice) => busyId === notice.id || busyId === notice.itemId;
    return { keep, keepForever, isBusy, snackbar };
}
