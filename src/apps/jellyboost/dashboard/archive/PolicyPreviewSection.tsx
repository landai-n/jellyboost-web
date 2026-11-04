import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import FormControlLabel from '@mui/material/FormControlLabel';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import React, { type ChangeEvent, type FC, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { daysSince, lastActivity } from 'jellyboost/archive/helpers';
import { usePolicyPreview, useRunPolicy } from 'jellyboost/archive/hooks';
import type { PolicyItem } from 'jellyboost/archive/types';
import { formatBytes } from 'jellyboost/discover/format';

import { policyReasonLabel } from './labels';

const days = (iso: string | null) => {
    const n = daysSince(iso);
    return n === null ? '—' : globalize.translate('JellyboostArchiveDaysAgo', n);
};

const Row: FC<{ item: PolicyItem, excluded: boolean }> = ({ item, excluded }) => (
    <TableRow hover>
        <TableCell sx={{ overflowWrap: 'anywhere' }}>
            <Typography variant='body2' sx={{ fontWeight: 600 }}>{item.title}</Typography>
            <Typography variant='caption' color='text.secondary'>
                {globalize.translate(item.kind === 'season' ? 'JellyboostArchiveTypeSeason' : 'JellyboostArchiveTypeMovie')}
                {!excluded && ` · ${globalize.translate('JellyboostArchiveFileCount', item.files)}`}
            </Typography>
        </TableCell>
        {!excluded && <TableCell align='right'>{formatBytes(item.bytes)}</TableCell>}
        <TableCell>{days(item.addedAt)}</TableCell>
        <TableCell>{lastActivity(item) ? days(lastActivity(item)) : globalize.translate('JellyboostArchiveNeverPlayed')}</TableCell>
        <TableCell>
            <Chip size='small' variant='outlined' color={excluded ? 'default' : 'primary'} label={policyReasonLabel(item.reason, item.detail)} />
        </TableCell>
    </TableRow>
);

const ItemTable: FC<{ items: PolicyItem[], excluded?: boolean }> = ({ items, excluded = false }) => (
    <TableContainer component={Paper} variant='outlined'>
        <Table size='small'>
            <TableHead>
                <TableRow>
                    <TableCell>{globalize.translate('LabelTitle')}</TableCell>
                    {!excluded && <TableCell align='right'>{globalize.translate('JellyboostArchiveColSize')}</TableCell>}
                    <TableCell>{globalize.translate('JellyboostArchiveColAdded')}</TableCell>
                    <TableCell>{globalize.translate('JellyboostArchiveColLastPlayed')}</TableCell>
                    <TableCell>{globalize.translate('JellyboostArchiveColReason')}</TableCell>
                </TableRow>
            </TableHead>
            <TableBody>
                {items.map(item => <Row key={item.itemId} item={item} excluded={excluded} />)}
            </TableBody>
        </Table>
    </TableContainer>
);

/** What the automatic policy would archive now (a dry run), and on request what it leaves alone and why. */
export const PolicyPreviewSection: FC = () => {
    const [ showExcluded, setShowExcluded ] = useState(false);
    const preview = usePolicyPreview(showExcluded);
    const run = useRunPolicy();
    const narrow = useMediaQuery('(max-width:600px)');
    const onToggle = useCallback((e: ChangeEvent<HTMLInputElement>) => setShowExcluded(e.target.checked), []);
    const { refetch } = preview;
    const onRefresh = useCallback(() => {
        void refetch();
    }, [ refetch ]);
    const { mutate } = run;
    const onRun = useCallback(() => {
        mutate();
    }, [ mutate ]);

    const data = preview.data;

    return (
        <Stack spacing={2}>
            <Typography color='text.secondary'>{globalize.translate('JellyboostArchivePolicyPreviewHelp')}</Typography>
            {data && !data.enabled && <Alert severity='info'>{globalize.translate('JellyboostArchivePolicyOff')}</Alert>}
            {preview.isError && <Alert severity='error'>{preview.error.message}</Alert>}

            <Stack direction='row' spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Button variant='outlined' onClick={onRefresh} disabled={preview.isFetching}>
                    {globalize.translate('JellyboostArchivePolicyRefresh')}
                </Button>
                <Button onClick={onRun} disabled={!data?.enabled || run.isPending || !data.candidates.length}>
                    {globalize.translate('JellyboostArchivePolicyRunNow')}
                </Button>
                <FormControlLabel
                    label={globalize.translate('JellyboostArchivePolicyShowExcluded')}
                    control={<Checkbox checked={showExcluded} onChange={onToggle} />}
                />
            </Stack>

            {run.isSuccess && (
                <Alert severity='success'>
                    {globalize.translate('JellyboostArchivePolicyRan', run.data.items, run.data.jobsQueued, formatBytes(run.data.totalBytes))}
                </Alert>
            )}
            {run.isError && <Alert severity='error'>{run.error.message}</Alert>}

            {data && (
                <>
                    <Typography variant='subtitle1' sx={{ fontWeight: 600 }}>
                        {data.candidates.length ?
                            globalize.translate('JellyboostArchivePolicyTotal', data.candidates.length, formatBytes(data.totalBytes)) :
                            globalize.translate('JellyboostArchivePolicyNone')}
                    </Typography>
                    {data.candidates.length > 0 && !narrow && <ItemTable items={data.candidates} />}
                    {data.candidates.length > 0 && narrow && (
                        <Stack spacing={1}>
                            {data.candidates.map(item => (
                                <Paper key={item.itemId} variant='outlined' sx={{ p: 1.5 }}>
                                    <Typography variant='body2' sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{item.title}</Typography>
                                    <Typography variant='caption' color='text.secondary'>
                                        {formatBytes(item.bytes)} · {days(item.addedAt)} · {policyReasonLabel(item.reason, item.detail)}
                                    </Typography>
                                </Paper>
                            ))}
                        </Stack>
                    )}
                    <Typography variant='body2' color='text.secondary'>
                        {globalize.translate('JellyboostArchivePolicyLeftAlone', data.excludedCount, data.alreadyArchived)}
                    </Typography>
                    {showExcluded && data.excluded.length > 0 && <ItemTable items={data.excluded} excluded />}
                </>
            )}
        </Stack>
    );
};
