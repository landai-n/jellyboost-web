import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import Typography from '@mui/material/Typography';
import React, { type FC, type ReactNode, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { useKeepNotice, useUndoKeep } from 'jellyboost/prune/hooks';
import { canKeep, countdownKey, daysLeft, displayNames } from 'jellyboost/prune/notices';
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

/**
 * Keeping a title with an undo for a misclick. The place that shows the notices renders `snackbar` once; the buttons call
 * `keep`. Shared by the home row and the details page, so both behave the same.
 */
export function useKeepWithUndo(): { keep: (notice: PruneNotice) => void, busyId: string | null, snackbar: ReactNode } {
    const keepNotice = useKeepNotice();
    const undoKeep = useUndoKeep();
    const [ message, setMessage ] = useState<{ id: string, text: string, undo: boolean } | null>(null);

    const keep = useCallback((notice: PruneNotice) => {
        keepNotice.mutate(notice.id, {
            onSuccess: result => setMessage({ id: result.kept.id, text: globalize.translate('JellyboostLeavingKept', displayNames(notice).title), undo: true }),
            onError: () => setMessage({ id: notice.id, text: globalize.translate('JellyboostLeavingKeepFailed'), undo: false })
        });
    }, [ keepNotice ]);

    const undo = useCallback(() => {
        if (message) undoKeep.mutate(message.id);
        setMessage(null);
    }, [ message, undoKeep ]);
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

    return { keep, busyId: keepNotice.isPending ? keepNotice.variables : null, snackbar };
}
