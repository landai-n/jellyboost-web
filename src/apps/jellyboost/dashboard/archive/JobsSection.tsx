import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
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
import useMediaQuery from '@mui/material/useMediaQuery';
import React, { type ChangeEvent, type FC, useCallback, useEffect, useState } from 'react';

import globalize from 'lib/globalize';

import { useArchiveJobs, useCancelJob, useMoveItem } from 'jellyboost/archive/hooks';
import {
    addSample,
    canCancel,
    isWaitingForSpace,
    etaSeconds,
    formatDuration,
    jobFraction,
    jobKind,
    type ProgressSample,
    speedBps
} from 'jellyboost/archive/helpers';
import { type ArchiveJob, type ArchiveStatus, JOB_STATES, type Resolution } from 'jellyboost/archive/types';
import { formatBytes } from 'jellyboost/discover/format';

import { jobStateLabel, jobStateTone, kindLabel, originLabel, stateLabel } from './labels';

const PAGE_SIZES = [ 10, 25, 50, 100 ];

const displayedRows = ({ from, to, count }: { from: number, to: number, count: number }) =>
    globalize.translate('ListPaging', from, to, count);

/** Speed and ETA of the running job, from the bytes seen by successive polls. */
export function useJobSpeed(job: ArchiveJob | null, updatedAt: number) {
    const [ samples, setSamples ] = useState<ProgressSample[]>([]);
    const jobId = job?.id;
    const bytes = job?.bytesDone;
    useEffect(() => {
        setSamples(prev => addSample(prev, jobId !== undefined && bytes !== undefined ? { jobId, bytes, at: updatedAt } : null));
    }, [ jobId, bytes, updatedAt ]);

    const bps = speedBps(samples);
    return { bps, eta: job ? etaSeconds(job, bps) : null };
}

const Progress: FC<{ job: ArchiveJob }> = ({ job }) => {
    const value = Math.round(jobFraction(job) * 100);
    return (
        <Stack direction='row' spacing={1} sx={{ alignItems: 'center', minWidth: 120 }}>
            <LinearProgress variant='determinate' value={value} sx={{ flex: 1, height: 6, borderRadius: 3 }} />
            <Typography variant='caption' sx={{ minWidth: '3ch', textAlign: 'right' }}>{value}%</Typography>
        </Stack>
    );
};

const StateChip: FC<{ job: ArchiveJob }> = ({ job }) => (
    <Chip size='small' color={jobStateTone(job)} variant={job.state === 'running' ? 'filled' : 'outlined'} label={jobStateLabel(job)} />
);

const CurrentJob: FC<{ status: ArchiveStatus, updatedAt: number }> = ({ status, updatedAt }) => {
    const job = status.currentJob;
    const { bps, eta } = useJobSpeed(job, updatedAt);
    if (!job) {
        return <Typography color='text.secondary'>{globalize.translate('JellyboostArchiveIdle')}</Typography>;
    }

    return (
        <Paper variant='outlined' sx={{ p: 2 }}>
            <Stack spacing={1.25}>
                <Stack direction='row' spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
                    <Chip size='small' color='primary' label={kindLabel(job.kind)} />
                    <Typography sx={{ fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere' }}>{job.title}</Typography>
                    {status.throttled && <Chip size='small' variant='outlined' color='warning' label={globalize.translate('JellyboostArchiveThrottled')} />}
                </Stack>
                <LinearProgress variant='determinate' value={Math.round(jobFraction(job) * 100)} sx={{ height: 8, borderRadius: 4 }} />
                <Stack direction='row' useFlexGap sx={{ flexWrap: 'wrap', columnGap: 3, rowGap: 0.5 }}>
                    <Typography variant='body2'>
                        {formatBytes(job.bytesDone)} / {formatBytes(job.bytesTotal)} ({Math.round(jobFraction(job) * 100)}%)
                    </Typography>
                    <Typography variant='body2' color='text.secondary'>
                        {bps ? globalize.translate('JellyboostArchiveSpeed', formatBytes(bps)) : globalize.translate('JellyboostArchiveSpeedUnknown')}
                    </Typography>
                    {eta !== null && (
                        <Typography variant='body2' color='text.secondary'>
                            {globalize.translate('JellyboostArchiveEta', formatDuration(eta))}
                        </Typography>
                    )}
                    <Typography variant='body2' color='text.secondary'>{originLabel(job.origin)}</Typography>
                </Stack>
            </Stack>
        </Paper>
    );
};

interface RowProps {
    job: ArchiveJob
    busy: boolean
    onCancel: (id: string) => void
    onResolve: (job: ArchiveJob, resolution: Resolution) => void
}

const JobActions: FC<RowProps> = ({ job, busy, onCancel, onResolve }) => {
    const cancel = useCallback(() => onCancel(job.id), [ job.id, onCancel ]);
    const keepSource = useCallback(() => onResolve(job, 'keep-source'), [ job, onResolve ]);
    const keepDestination = useCallback(() => onResolve(job, 'keep-destination'), [ job, onResolve ]);

    return (
        <Stack direction='row' useFlexGap sx={{ flexWrap: 'wrap', gap: 0.5 }}>
            {job.conflict && (
                <>
                    <Button size='small' variant='outlined' color='warning' disabled={busy} onClick={keepSource}>
                        {globalize.translate('JellyboostArchiveKeepSource')}
                    </Button>
                    <Button size='small' variant='outlined' color='warning' disabled={busy} onClick={keepDestination}>
                        {globalize.translate('JellyboostArchiveKeepDestination')}
                    </Button>
                </>
            )}
            {canCancel(job) && (
                <Button size='small' variant='outlined' color='error' disabled={busy} onClick={cancel}>
                    {globalize.translate('ButtonCancel')}
                </Button>
            )}
        </Stack>
    );
};

const ConflictChip: FC<{ job: ArchiveJob }> = ({ job }) => job.conflict ? (
    <Chip size='small' color='warning' label={globalize.translate('JellyboostArchiveConflict')} />
) : null;

const retryNote = (job: ArchiveJob) => {
    if (job.state !== 'queued' || !job.nextAttemptAt) return null;
    const at = new Date(job.nextAttemptAt);
    return Number.isNaN(at.getTime()) || at.getTime() <= Date.now() ?
        null : globalize.translate('JellyboostArchiveRetryAt', at.toLocaleTimeString(globalize.getCurrentLocale(), { hour: '2-digit', minute: '2-digit' }));
};

const JobTable: FC<{ jobs: ArchiveJob[] } & Omit<RowProps, 'job'>> = ({ jobs, ...actions }) => (
    <TableContainer>
        <Table size='small'>
            <TableHead>
                <TableRow>
                    <TableCell>{globalize.translate('JellyboostArchiveColKind')}</TableCell>
                    <TableCell>{globalize.translate('LabelTitle')}</TableCell>
                    <TableCell>{globalize.translate('JellyboostArchiveColOrigin')}</TableCell>
                    <TableCell align='right'>{globalize.translate('JellyboostArchiveColPriority')}</TableCell>
                    <TableCell>{globalize.translate('LabelStatus')}</TableCell>
                    <TableCell>{globalize.translate('JellyboostArchiveColProgress')}</TableCell>
                    <TableCell align='right'>{globalize.translate('JellyboostArchiveColAttempts')}</TableCell>
                    <TableCell>{globalize.translate('JellyboostArchiveColError')}</TableCell>
                    <TableCell />
                </TableRow>
            </TableHead>
            <TableBody>
                {jobs.map(job => (
                    <TableRow key={job.id} hover>
                        <TableCell>{kindLabel(job.kind)}</TableCell>
                        <TableCell sx={{ maxWidth: 260, overflowWrap: 'anywhere' }}>{job.title}</TableCell>
                        <TableCell>{originLabel(job.origin)}</TableCell>
                        <TableCell align='right'>{job.priority}</TableCell>
                        <TableCell>
                            <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
                                <StateChip job={job} />
                                <ConflictChip job={job} />
                                {retryNote(job) && <Typography variant='caption' color='text.secondary'>{retryNote(job)}</Typography>}
                            </Stack>
                        </TableCell>
                        <TableCell><Progress job={job} /></TableCell>
                        <TableCell align='right'>{job.attempts}</TableCell>
                        <TableCell sx={{ maxWidth: 280, overflowWrap: 'anywhere' }}>
                            <Typography variant='caption' color={job.state === 'failed' ? 'error' : 'text.secondary'}>{isWaitingForSpace(job) ? null : job.lastError}</Typography>
                        </TableCell>
                        <TableCell><JobActions job={job} {...actions} /></TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    </TableContainer>
);

const JobCards: FC<{ jobs: ArchiveJob[] } & Omit<RowProps, 'job'>> = ({ jobs, ...actions }) => (
    <Stack spacing={1.5}>
        {jobs.map(job => (
            <Paper key={job.id} variant='outlined' sx={{ p: 1.5 }}>
                <Stack spacing={1}>
                    <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{job.title}</Typography>
                    <Stack direction='row' useFlexGap sx={{ flexWrap: 'wrap', gap: 0.75, alignItems: 'center' }}>
                        <StateChip job={job} />
                        <ConflictChip job={job} />
                        <Typography variant='caption' color='text.secondary'>
                            {kindLabel(job.kind)} · {originLabel(job.origin)} · {globalize.translate('JellyboostArchiveColPriority')} {job.priority}
                            {job.attempts > 0 && ` · ${globalize.translate('JellyboostArchiveColAttempts')} ${job.attempts}`}
                        </Typography>
                    </Stack>
                    <Progress job={job} />
                    {job.lastError && !isWaitingForSpace(job) && (
                        <Typography variant='caption' color={job.state === 'failed' ? 'error' : 'text.secondary'} sx={{ overflowWrap: 'anywhere' }}>
                            {job.lastError}
                        </Typography>
                    )}
                    {retryNote(job) && <Typography variant='caption' color='text.secondary'>{retryNote(job)}</Typography>}
                    <JobActions job={job} {...actions} />
                </Stack>
            </Paper>
        ))}
    </Stack>
);

interface Props {
    status: ArchiveStatus
    statusUpdatedAt: number
}

export const JobsSection: FC<Props> = ({ status, statusUpdatedAt }) => {
    const [ state, setState ] = useState('');
    const [ page, setPage ] = useState(0);
    const [ pageSize, setPageSize ] = useState(25);
    const compact = useMediaQuery('(max-width: 900px)');
    const jobs = useArchiveJobs(state || null, page * pageSize, pageSize);
    const cancel = useCancelJob();
    const move = useMoveItem();
    const { mutate: cancelJob } = cancel;
    const { mutate: moveItem } = move;

    const onState = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        setState(e.target.value);
        setPage(0);
    }, []);
    const onPage = useCallback((_e: unknown, next: number) => setPage(next), []);
    const onPageSize = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        setPageSize(Number(e.target.value));
        setPage(0);
    }, []);
    const onCancel = useCallback((id: string) => cancelJob(id), [ cancelJob ]);
    const onResolve = useCallback((job: ArchiveJob, resolution: Resolution) => {
        // the failed attempt is settled by asking for the same move again, with the resolution
        moveItem({ itemId: job.itemId, kind: jobKind(job), resolution });
    }, [ moveItem ]);

    const items = jobs.data?.items ?? [];
    const busy = cancel.isPending || move.isPending;
    const error = cancel.error ?? move.error ?? (jobs.isError ? jobs.error : null);

    return (
        <Stack spacing={2.5}>
            <CurrentJob status={status} updatedAt={statusUpdatedAt} />

            <TextField select size='small' label={globalize.translate('JellyboostArchiveFilter')} value={state} onChange={onState} sx={{ maxWidth: 280 }}>
                <MenuItem value=''>{globalize.translate('JellyboostArchiveAllStates')} ({Object.values(status.jobStates).reduce((a, b) => a + b, 0)})</MenuItem>
                {JOB_STATES.map(s => (
                    <MenuItem key={s} value={s}>{stateLabel(s)} ({status.jobStates[s] ?? 0})</MenuItem>
                ))}
            </TextField>

            {error && <Alert severity='error'>{error.message}</Alert>}
            {move.isSuccess && <Alert severity='success' onClose={move.reset}>{globalize.translate('JellyboostArchiveRequeued')}</Alert>}

            {items.length === 0 ? (
                !jobs.isPending && <Typography color='text.secondary'>{globalize.translate('JellyboostArchiveNoJobs')}</Typography>
            ) : (
                <Box>
                    {compact ?
                        <JobCards jobs={items} busy={busy} onCancel={onCancel} onResolve={onResolve} /> :
                        <JobTable jobs={items} busy={busy} onCancel={onCancel} onResolve={onResolve} />}
                    <TablePagination
                        component='div'
                        count={jobs.data?.totalRecordCount ?? 0}
                        page={page}
                        onPageChange={onPage}
                        rowsPerPage={pageSize}
                        rowsPerPageOptions={PAGE_SIZES}
                        onRowsPerPageChange={onPageSize}
                        labelRowsPerPage={globalize.translate('JellyboostArchiveRowsPerPage')}
                        labelDisplayedRows={displayedRows}
                    />
                </Box>
            )}
        </Stack>
    );
};
