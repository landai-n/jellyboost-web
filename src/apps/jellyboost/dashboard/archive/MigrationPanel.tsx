import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { useArchiverrMigrationStatus, useStartArchiverrMigration } from 'jellyboost/archive/hooks';
import {
    canRunMigration,
    canSimulateMigration,
    countWarnings,
    dryRunDone as isDryRunDone,
    filterTitles,
    migrationProgress,
    statusCounts,
    WARNINGS_FILTER
} from 'jellyboost/archive/migration';
import type { MigrationReport } from 'jellyboost/archive/types';
import { formatBytes } from 'jellyboost/discover/format';

import { migrationPhaseLabel, migrationStatusLabel, migrationTone } from './labels';

const PAGE_SIZES = [ 25, 50, 100 ];

const displayedRows = ({ from, to, count }: { from: number, to: number, count: number }) =>
    globalize.translate('ListPaging', from, to, count);

function reportHeadline(report: MigrationReport): { severity: 'info' | 'success' | 'warning', text: string } {
    if (!report.ran) return { severity: 'info', text: globalize.translate('JellyboostArchiveMigNotRun', report.notRunReason ?? '–') };
    const text = globalize.translate(report.dryRun ? 'JellyboostArchiveMigDryDone' : 'JellyboostArchiveMigRunDone');
    return { severity: report.failed > 0 ? 'warning' : 'success', text };
}

function stubStatus(lib: MigrationReport['stubLibraries'][number], dryRun: boolean): string {
    let key = 'JellyboostArchiveMigKept';
    if (lib.removed) key = 'JellyboostArchiveMigRemoved';
    else if (dryRun) key = 'JellyboostArchiveMigWillRemoveOrKept';
    return globalize.translate(key);
}

const Report: FC<{ report: MigrationReport }> = ({ report }) => {
    const headline = reportHeadline(report);
    const [ filter, setFilter ] = useState('');
    const [ page, setPage ] = useState(0);
    const [ pageSize, setPageSize ] = useState(25);
    const onFilter = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        setFilter(e.target.value);
        setPage(0);
    }, []);
    const onPage = useCallback((_e: unknown, next: number) => setPage(next), []);
    const onPageSize = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        setPageSize(Number(e.target.value));
        setPage(0);
    }, []);

    const counts = statusCounts(report.titles);
    const warnings = countWarnings(report.titles);
    const rows = filterTitles(report.titles, filter);
    const visible = rows.slice(page * pageSize, (page + 1) * pageSize);

    return (
        <Stack spacing={2}>
            <Alert severity={headline.severity}>{headline.text}</Alert>

            <Stack direction='row' useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }}>
                {counts.map(({ status, count }) => (
                    <Chip key={status} color={migrationTone(status)} variant='outlined' label={`${migrationStatusLabel(status)}: ${count}`} />
                ))}
                {warnings > 0 && <Chip color='warning' variant='outlined' label={globalize.translate('JellyboostArchiveMigWarnings', warnings)} />}
                <Chip variant='outlined' label={globalize.translate('JellyboostArchiveMigFiles', report.files, formatBytes(report.bytes))} />
            </Stack>

            <Typography variant='body2' color='text.secondary'>
                {report.lts.performed ?
                    globalize.translate('JellyboostArchiveMigLtsDone', report.lts.directories, report.lts.files, formatBytes(report.lts.bytes), Math.round(report.lts.seconds)) :
                    globalize.translate('JellyboostArchiveMigLtsInfo', report.lts.titlesToList)}
            </Typography>

            {report.followUps.length > 0 && (
                <Stack spacing={0.5}>
                    <Typography variant='subtitle2' sx={{ fontWeight: 600 }}>{globalize.translate('JellyboostArchiveMigFollowUps')}</Typography>
                    <Box component='ul' sx={{ m: 0, pl: 3 }}>
                        {report.followUps.map(text => <li key={text}><Typography variant='body2'>{text}</Typography></li>)}
                    </Box>
                </Stack>
            )}

            {report.stubLibraries.length > 0 && (
                <Stack spacing={0.5}>
                    <Typography variant='subtitle2' sx={{ fontWeight: 600 }}>{globalize.translate('JellyboostArchiveMigStubs')}</Typography>
                    <TableContainer>
                        <Table size='small'>
                            <TableHead>
                                <TableRow>
                                    <TableCell>{globalize.translate('JellyboostArchiveMigRoot')}</TableCell>
                                    <TableCell>{globalize.translate('JellyboostArchiveMigCategory')}</TableCell>
                                    <TableCell align='right'>{globalize.translate('JellyboostArchiveMigStubItems')}</TableCell>
                                    <TableCell>{globalize.translate('LabelStatus')}</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {report.stubLibraries.map(lib => (
                                    <TableRow key={lib.root}>
                                        <TableCell sx={{ overflowWrap: 'anywhere' }}>{lib.root}</TableCell>
                                        <TableCell>{lib.category}</TableCell>
                                        <TableCell align='right'>{lib.stubItems}</TableCell>
                                        <TableCell>
                                            {stubStatus(lib, report.dryRun)}
                                            {lib.reason && ` · ${lib.reason}`}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Stack>
            )}

            <TextField select size='small' label={globalize.translate('JellyboostArchiveFilter')} value={filter} onChange={onFilter} sx={{ maxWidth: 280 }}>
                <MenuItem value=''>{globalize.translate('JellyboostArchiveAllStates')} ({report.titles.length})</MenuItem>
                {counts.map(({ status, count }) => (
                    <MenuItem key={status} value={status}>{migrationStatusLabel(status)} ({count})</MenuItem>
                ))}
                {warnings > 0 && <MenuItem value={WARNINGS_FILTER}>{globalize.translate('JellyboostArchiveMigWithWarnings')} ({warnings})</MenuItem>}
            </TextField>

            <TableContainer>
                <Table size='small'>
                    <TableHead>
                        <TableRow>
                            <TableCell>{globalize.translate('LabelTitle')}</TableCell>
                            <TableCell>{globalize.translate('LabelStatus')}</TableCell>
                            <TableCell align='right'>{globalize.translate('JellyboostArchiveMigFileCol')}</TableCell>
                            <TableCell align='right'>{globalize.translate('JellyboostArchiveColSize')}</TableCell>
                            <TableCell>{globalize.translate('JellyboostArchiveMigDetails')}</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {visible.map(t => (
                            <TableRow key={`${t.kind}:${t.key}`} hover>
                                <TableCell sx={{ maxWidth: 320, overflowWrap: 'anywhere' }}>{t.key}</TableCell>
                                <TableCell><Chip size='small' variant='outlined' color={migrationTone(t.status)} label={migrationStatusLabel(t.status)} /></TableCell>
                                <TableCell align='right'>{t.files}</TableCell>
                                <TableCell align='right'>{t.bytes > 0 ? formatBytes(t.bytes) : '–'}</TableCell>
                                <TableCell sx={{ maxWidth: 360, overflowWrap: 'anywhere' }}>
                                    {t.reason && <Typography variant='caption' color={t.status === 'failed' ? 'error' : 'text.secondary'} component='div'>{t.reason}</Typography>}
                                    {t.warnings.map(w => <Typography key={w} variant='caption' color='warning.main' component='div'>{w}</Typography>)}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
            <TablePagination
                component='div'
                count={rows.length}
                page={page}
                onPageChange={onPage}
                rowsPerPage={pageSize}
                rowsPerPageOptions={PAGE_SIZES}
                onRowsPerPageChange={onPageSize}
                labelRowsPerPage={globalize.translate('JellyboostArchiveRowsPerPage')}
                labelDisplayedRows={displayedRows}
            />
        </Stack>
    );
};

interface Props {
    archiveEnabled: boolean
    /** The saved path: the server migrates from the saved configuration, not from the form. */
    savedDatabasePath: string
    /** The form has unsaved changes to the Archiverr settings. */
    dirty: boolean
}

/**
 * Simulate and run the Archiverr migration. The run starts in the background (POST /Jellyboost/Archive/Migration/Archiverr?wait=false)
 * and the page follows it (GET .../Archiverr/Status), because a real run outlasts a proxy's timeout.
 */
export const MigrationPanel: FC<Props> = ({ archiveEnabled, savedDatabasePath, dirty }) => {
    const start = useStartArchiverrMigration();
    const { mutate } = start;
    const { data: status, error: statusError } = useArchiverrMigrationStatus();
    // a run found on page load (or started elsewhere) does not unlock the real run: only a dry run started from this page does
    const [ startedHere, setStartedHere ] = useState(false);
    const [ confirming, setConfirming ] = useState(false);

    const onSimulate = useCallback(() => mutate(true, { onSuccess: started => started && setStartedHere(true) }), [ mutate ]);
    const onAskRun = useCallback(() => setConfirming(true), []);
    const onCancel = useCallback(() => setConfirming(false), []);
    const onRun = useCallback(() => {
        setConfirming(false);
        // the dry run described the state before this run: its report is replaced by the real run's, so another dry run is needed before running again
        mutate(false, { onSuccess: started => started && setStartedHere(true) });
    }, [ mutate ]);

    const running = !!status?.running || start.isPending;
    const progress = migrationProgress(status);
    let progressText = globalize.translate('JellyboostArchiveMigWorking');
    if (progress?.phase) {
        const label = migrationPhaseLabel(progress.phase);
        progressText = progress.total > 0 ? globalize.translate('JellyboostArchiveMigProgress', label, progress.done, progress.total) : label;
    }

    const dryRunDone = isDryRunDone(status, startedHere);
    const state = { archiveEnabled, savedDatabasePath, dirty };
    const canSimulate = canSimulateMigration(state) && !running;
    const canRun = canRunMigration({ ...state, dryRunDone }) && !running;

    return (
        <Stack spacing={2}>
            {!archiveEnabled && <Alert severity='info'>{globalize.translate('JellyboostArchiveMigNeedsArchive')}</Alert>}
            {archiveEnabled && !savedDatabasePath.trim() && <Alert severity='info'>{globalize.translate('JellyboostArchiveMigNeedsDb')}</Alert>}
            {archiveEnabled && savedDatabasePath.trim() && dirty && <Alert severity='info'>{globalize.translate('JellyboostArchiveMigSaveFirst')}</Alert>}
            <Stack direction='row' spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <Button variant='outlined' disabled={!canSimulate} onClick={onSimulate}>{globalize.translate('JellyboostArchiveMigSimulate')}</Button>
                <Button variant='contained' disabled={!canRun} onClick={onAskRun}>{globalize.translate('JellyboostArchiveMigRun')}</Button>
            </Stack>
            {!dryRunDone && canSimulate && <Typography variant='caption' color='text.secondary'>{globalize.translate('JellyboostArchiveMigSimulateFirst')}</Typography>}
            {running && (
                <Stack spacing={1}>
                    <Typography color='text.secondary'>
                        {progressText}
                    </Typography>
                    <LinearProgress
                        variant={progress && progress.total > 0 ? 'determinate' : 'indeterminate'}
                        value={progress && progress.total > 0 ? (100 * progress.done) / progress.total : 0}
                    />
                </Stack>
            )}
            {start.isError && <Alert severity='error'>{start.error.message}</Alert>}
            {statusError && <Alert severity='error'>{statusError.message}</Alert>}
            {!running && status?.lastError && <Alert severity='error'>{globalize.translate('JellyboostArchiveMigError', status.lastError)}</Alert>}
            {!running && status?.lastReport && <Report report={status.lastReport} />}

            <Dialog open={confirming} onClose={onCancel}>
                <DialogTitle>{globalize.translate('JellyboostArchiveMigConfirmTitle')}</DialogTitle>
                <DialogContent>
                    <DialogContentText>{globalize.translate('JellyboostArchiveMigConfirmText')}</DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onCancel}>{globalize.translate('ButtonCancel')}</Button>
                    <Button onClick={onRun}>{globalize.translate('JellyboostArchiveMigRun')}</Button>
                </DialogActions>
            </Dialog>
        </Stack>
    );
};
