import Alert from '@mui/material/Alert';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';

import { formatBytes } from 'jellyboost/discover/format';
import { KeepButton, KeepForeverButton, countdownText, useKeepWithUndo } from '../../leaving/LeavingActions';
import { noteKey } from 'jellyboost/prune/labels';
import { displayNames, pending, sortedBySoonest } from 'jellyboost/prune/notices';
import { usePrunePreview } from 'jellyboost/prune/hooks';

/** The titles announced now, with the countdown people see; an administrator can keep one from here. */
export const NoticesSection: FC = () => {
    const preview = usePrunePreview();
    const { keep, keepForever, isBusy, snackbar } = useKeepWithUndo();
    const notices = sortedBySoonest(pending(preview.data?.pending));

    if (preview.data && !notices.length) return <Typography color='text.secondary'>{globalize.translate('JellyboostPruneNoNotices')}</Typography>;

    return (
        <>
            <TableContainer component={Paper} variant='outlined'>
                <Table size='small'>
                    <TableHead>
                        <TableRow>
                            <TableCell>{globalize.translate('LabelTitle')}</TableCell>
                            <TableCell align='right'>{globalize.translate('JellyboostArchiveColSize')}</TableCell>
                            <TableCell>{globalize.translate('JellyboostPruneColLeaves')}</TableCell>
                            <TableCell />
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {notices.map(notice => {
                            const names = displayNames(notice);
                            const note = noteKey(notice.note);
                            return (
                                <TableRow key={notice.id} hover>
                                    <TableCell sx={{ overflowWrap: 'anywhere' }}>
                                        <Typography variant='body2' sx={{ fontWeight: 600 }}>
                                            {names.seasonNumber === null ? names.title : `${names.title} · ${globalize.translate('JellyboostLeavingSeasonNumber', names.seasonNumber)}`}
                                        </Typography>
                                        {note && <Alert severity='warning' sx={{ py: 0 }}>{globalize.translate(note)}</Alert>}
                                    </TableCell>
                                    <TableCell align='right'>{formatBytes(notice.bytes)}</TableCell>
                                    <TableCell>{countdownText(notice)}</TableCell>
                                    <TableCell align='right'>
                                        <KeepButton notice={notice} userMayKeep onKeep={keep} busy={isBusy(notice)} />
                                        <KeepForeverButton notice={notice} userMayKeep onKeepForever={keepForever} busy={isBusy(notice)} />
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </TableContainer>
            {snackbar}
        </>
    );
};
