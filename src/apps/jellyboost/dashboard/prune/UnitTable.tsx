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
import { reasonKey } from 'jellyboost/prune/labels';
import type { PruneUnit } from 'jellyboost/prune/types';

const ago = (iso: string | null) => {
    if (!iso) return globalize.translate('JellyboostArchiveNeverPlayed');
    const n = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
    return globalize.translate('JellyboostArchiveDaysAgo', n);
};

const tierKey = { sts: 'JellyboostArchiveTierSts', lts: 'JellyboostArchiveTierLts', mixed: 'JellyboostArchiveTierMixed' } as const;

/** A reason code in words, with its detail (a user name) after it. */
export const reasonText = (code: string | null, detail: string | null): string => {
    const key = reasonKey(code);
    const text = key ? globalize.translate(key) : (code ?? '');
    return detail && code !== 'too-new' ? `${text} (${detail})` : text;
};

interface Props {
    units: PruneUnit[]
    /** Show why the title is left alone instead of where its files are. */
    excluded?: boolean
}

/** Titles the pruning looked at: size, when added, last real play, and where they are (or why they are left alone). */
export const UnitTable: FC<Props> = ({ units, excluded = false }) => (
    <TableContainer component={Paper} variant='outlined'>
        <Table size='small'>
            <TableHead>
                <TableRow>
                    <TableCell>{globalize.translate('LabelTitle')}</TableCell>
                    <TableCell align='right'>{globalize.translate('JellyboostArchiveColSize')}</TableCell>
                    <TableCell>{globalize.translate('JellyboostArchiveColAdded')}</TableCell>
                    <TableCell>{globalize.translate('JellyboostArchiveColLastPlayed')}</TableCell>
                    <TableCell>{globalize.translate(excluded ? 'JellyboostArchiveColReason' : 'JellyboostArchiveColTier')}</TableCell>
                </TableRow>
            </TableHead>
            <TableBody>
                {units.map(unit => (
                    <TableRow key={unit.itemId} hover>
                        <TableCell sx={{ overflowWrap: 'anywhere' }}>
                            <Typography variant='body2' sx={{ fontWeight: 600 }}>{unit.title}</Typography>
                            <Typography variant='caption' color='text.secondary'>
                                {globalize.translate(unit.kind === 'season' ? 'JellyboostArchiveTypeSeason' : 'JellyboostArchiveTypeMovie')}
                            </Typography>
                        </TableCell>
                        <TableCell align='right'>{formatBytes(unit.bytes)}</TableCell>
                        <TableCell>{ago(unit.addedAt)}</TableCell>
                        <TableCell>{ago(unit.lastPlayedAt)}</TableCell>
                        <TableCell>
                            <Chip
                                size='small'
                                variant='outlined'
                                color={excluded ? 'default' : 'primary'}
                                label={excluded ? reasonText(unit.reason, unit.detail) : globalize.translate(tierKey[unit.tier])}
                            />
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    </TableContainer>
);
