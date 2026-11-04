import AllInclusive from '@mui/icons-material/AllInclusive';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import { useKeepForeverList, useRemoveKeepForever } from 'jellyboost/prune/hooks';
import type { PruneKeepForeverEntry } from 'jellyboost/prune/types';
import { formatDateTime } from 'jellyboost/locale';

const date = (iso: string | null) => formatDateTime(iso);

const Row: FC<{ entry: PruneKeepForeverEntry, busy: boolean, onRemove: (id: string) => void }> = ({ entry, busy, onRemove }) => {
    const remove = useCallback(() => onRemove(entry.itemId), [ entry.itemId, onRemove ]);
    return (
        <TableRow hover>
            <TableCell sx={{ overflowWrap: 'anywhere' }}>
                <Typography variant='body2' sx={{ fontWeight: 600 }}>
                    <AllInclusive fontSize='inherit' sx={{ mr: 0.75, verticalAlign: 'text-bottom' }} />
                    {entry.title}
                </Typography>
                {!entry.active && (
                    <Typography variant='caption' color='text.secondary'>
                        {globalize.translate('JellyboostKeptForeverReleased', entry.removedByName ?? '', date(entry.removedAt))}
                    </Typography>
                )}
            </TableCell>
            <TableCell>{entry.keptByName ?? ''}</TableCell>
            <TableCell>{date(entry.keptAt)}</TableCell>
            <TableCell align='right'>
                {entry.active && (
                    <Button size='small' variant='outlined' onClick={remove} disabled={busy}>
                        {globalize.translate('JellyboostKeptForeverRemove')}
                    </Button>
                )}
            </TableCell>
        </TableRow>
    );
};

/** The titles kept forever, who kept them and when, with a button to let them be pruned again; released ones stay below as history. */
export const KeptForeverSection: FC = () => {
    const list = useKeepForeverList();
    const remove = useRemoveKeepForever();
    const onRemove = useCallback((id: string) => remove.mutate(id), [ remove ]);

    if (list.isError) return <Alert severity='error'>{list.error.message}</Alert>;
    const rows = [ ...(list.data ?? []) ].sort((a, b) => Number(b.active) - Number(a.active));
    if (list.data && !rows.length) return <Typography color='text.secondary'>{globalize.translate('JellyboostKeptForeverNone')}</Typography>;

    return (
        <>
            {remove.isError && <Alert severity='error' sx={{ mb: 1 }}>{globalize.translate('JellyboostKeptForeverRemoveFailed')}</Alert>}
            <TableContainer component={Paper} variant='outlined'>
                <Table size='small'>
                    <TableHead>
                        <TableRow>
                            <TableCell>{globalize.translate('LabelTitle')}</TableCell>
                            <TableCell>{globalize.translate('JellyboostPruneColBy')}</TableCell>
                            <TableCell>{globalize.translate('JellyboostPruneColWhen')}</TableCell>
                            <TableCell />
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {rows.map(entry => (
                            <Row
                                key={entry.itemId}
                                entry={entry}
                                busy={remove.isPending && remove.variables === entry.itemId}
                                onRemove={onRemove}
                            />
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </>
    );
};
