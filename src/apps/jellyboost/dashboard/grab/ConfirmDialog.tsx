import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import React, { type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

/** What a confirm dialog asks, and what it does on "yes". */
export interface Confirmation {
    title: string
    text: string
    confirmLabel: string
    onConfirm: () => void
}

interface Props {
    confirmation: Confirmation | null
    onClose: () => void
}

/** The "are you sure" of the destructive actions of the grab pages. */
export const ConfirmDialog: FC<Props> = ({ confirmation, onClose }) => {
    const { onConfirm } = confirmation ?? {};
    const onYes = useCallback(() => {
        onConfirm?.();
        onClose();
    }, [ onConfirm, onClose ]);

    return (
        <Dialog open={confirmation !== null} onClose={onClose}>
            <DialogTitle>{confirmation?.title}</DialogTitle>
            <DialogContent>
                <DialogContentText>{confirmation?.text}</DialogContentText>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>{globalize.translate('ButtonCancel')}</Button>
                <Button color='error' onClick={onYes}>{confirmation?.confirmLabel}</Button>
            </DialogActions>
        </Dialog>
    );
};
