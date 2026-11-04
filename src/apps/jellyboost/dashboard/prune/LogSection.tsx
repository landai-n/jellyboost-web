import Alert from '@mui/material/Alert';
import Chip from '@mui/material/Chip';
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
import { reasonKey, stateKey } from 'jellyboost/prune/labels';
import { displayNames } from 'jellyboost/prune/notices';
import { usePruneLog } from 'jellyboost/prune/hooks';
import { formatDateTime } from 'jellyboost/locale';

const date = (iso: string | null) => formatDateTime(iso);

/** The audit log: what was removed, kept or withdrawn, when, by whom, and how much space it freed. */
export const LogSection: FC = () => {
    const log = usePruneLog();
    if (log.isError) return <Alert severity='error'>{log.error.message}</Alert>;

    const rows = (log.data ?? []).filter(n => n.state !== 'pending');
    if (log.data && !rows.length) return <Typography color='text.secondary'>{globalize.translate('JellyboostPruneNoLog')}</Typography>;

    return (
        <TableContainer component={Paper} variant='outlined'>
            <Table size='small'>
                <TableHead>
                    <TableRow>
                        <TableCell>{globalize.translate('LabelTitle')}</TableCell>
                        <TableCell>{globalize.translate('JellyboostPruneColState')}</TableCell>
                        <TableCell>{globalize.translate('JellyboostPruneColWhen')}</TableCell>
                        <TableCell>{globalize.translate('JellyboostPruneColBy')}</TableCell>
                        <TableCell align='right'>{globalize.translate('JellyboostPruneColFreed')}</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {rows.map(notice => {
                        const names = displayNames(notice);
                        const why = reasonKey(notice.reason);
                        return (
                            <TableRow key={notice.id} hover>
                                <TableCell sx={{ overflowWrap: 'anywhere' }}>
                                    {names.seasonNumber === null ? names.title : `${names.title} · ${globalize.translate('JellyboostLeavingSeasonNumber', names.seasonNumber)}`}
                                </TableCell>
                                <TableCell>
                                    <Chip size='small' variant='outlined' label={globalize.translate(stateKey(notice.state))} />
                                    {why && <Typography variant='caption' color='text.secondary' sx={{ ml: 1 }}>{globalize.translate(why)}</Typography>}
                                </TableCell>
                                <TableCell>{date(notice.resolvedAt)}</TableCell>
                                <TableCell>{notice.resolvedByName ?? ''}</TableCell>
                                <TableCell align='right'>{notice.freedBytes > 0 ? formatBytes(notice.freedBytes) : ''}</TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </TableContainer>
    );
};
