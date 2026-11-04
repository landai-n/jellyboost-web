import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';

import { formatBytes } from 'jellyboost/discover/format';
import { type DiskLevel, diskLevel, ltsFullBanner, marginPosition, usedFraction } from 'jellyboost/archive/helpers';
import { type ArchiveStatus, type ArchiveVolume, FILE_STATES } from 'jellyboost/archive/types';

import { tierLabel } from './labels';

const LEVEL_COLORS: Record<DiskLevel, string> = {
    ok: 'var(--jb-primary, #00a4dc)',
    warn: 'var(--mui-palette-warning-main, #ffa726)',
    full: 'var(--jb-error, #cf6679)'
};

interface DiskBarProps {
    title: string
    volume: ArchiveVolume
    /** GB to keep free: draws the marker and colours the bar */
    marginGB?: number
}

/** Used/free space of a volume, with the "keep this much free" margin as a marker. */
export const DiskBar: FC<DiskBarProps> = ({ title, volume, marginGB = 0 }) => {
    const used = usedFraction(volume.totalBytes, volume.freeBytes);
    const marker = marginPosition(volume.totalBytes, marginGB);
    const level = diskLevel(volume.totalBytes, volume.freeBytes, marginGB);
    const percent = Math.round(used * 100);

    return (
        <Stack spacing={0.75}>
            <Stack direction='row' spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                <Typography variant='subtitle2' sx={{ fontWeight: 600 }}>{title}</Typography>
                <Typography variant='body2' color='text.secondary'>
                    {globalize.translate('JellyboostArchiveDiskUsage', formatBytes(volume.totalBytes - volume.freeBytes), formatBytes(volume.totalBytes), percent)}
                </Typography>
            </Stack>
            <Box
                role='meter'
                aria-label={title}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                sx={{
                    position: 'relative',
                    height: 10,
                    borderRadius: 5,
                    bgcolor: 'var(--jb-track, rgba(128, 128, 128, 0.25))'
                }}
            >
                <Box sx={{ width: `${percent}%`, height: '100%', borderRadius: 5, bgcolor: LEVEL_COLORS[level], transition: 'width 0.4s' }} />
                {marker !== null && (
                    <Box
                        title={globalize.translate('JellyboostArchiveMarginMarker', marginGB)}
                        sx={{
                            position: 'absolute',
                            top: -3,
                            bottom: -3,
                            left: `${marker * 100}%`,
                            width: 2,
                            bgcolor: 'var(--jb-on-background, currentcolor)',
                            opacity: 0.8
                        }}
                    />
                )}
            </Box>
            <Typography variant='caption' color='text.secondary' sx={{ overflowWrap: 'anywhere' }}>
                {globalize.translate('JellyboostArchiveDiskFree', formatBytes(volume.freeBytes))}
                {marker !== null && ` · ${globalize.translate('JellyboostArchiveMarginAt', marginGB)}`}
                {` · ${(volume.paths?.length ? volume.paths : [ volume.path ]).join(', ')}`}
            </Typography>
        </Stack>
    );
};

const Stat: FC<{ label: string, value: number, dim?: boolean }> = ({ label, value, dim }) => (
    <Paper variant='outlined' sx={{ px: 2, py: 1.25, minWidth: 0, opacity: dim && value === 0 ? 0.6 : 1 }}>
        <Typography variant='h2' component='div' sx={{ fontSize: '1.5rem', lineHeight: 1.2 }}>
            {value.toLocaleString(globalize.getCurrentLocale())}
        </Typography>
        <Typography variant='caption' color='text.secondary'>{label}</Typography>
    </Paper>
);

const Dot: FC<{ on: boolean, tone?: string }> = ({ on, tone = 'var(--jb-primary, #00a4dc)' }) => (
    <Box component='span' aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', ml: 1, bgcolor: on ? tone : 'var(--jb-outline, #888)' }} />
);

/** Shown while archiving waits for room on the archive disk. Plain words: nothing is wrong with playback. */
export const LtsFullBanner: FC<{ status: ArchiveStatus }> = ({ status }) => {
    const banner = ltsFullBanner(status);
    if (!banner) return null;

    return (
        <Alert severity='warning'>
            {globalize.translate(
                banner.jobs === 1 ? 'JellyboostArchiveLtsFullOne' : 'JellyboostArchiveLtsFull',
                banner.jobs,
                formatBytes(banner.bytesNeeded),
                formatBytes(banner.freeBytes)
            )}
        </Alert>
    );
};

interface Props {
    status: ArchiveStatus
    marginGB: number
}

export const StatusSection: FC<Props> = ({ status, marginGB }) => (
    <Stack spacing={3}>
        <Stack direction='row' useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }}>
            <Chip
                variant='outlined'
                icon={<Dot on={status.ltsAwake} />}
                label={globalize.translate(status.ltsAwake ? 'JellyboostArchiveLtsAwake' : 'JellyboostArchiveLtsAsleep')}
            />
            <Chip
                variant='outlined'
                icon={<Dot on={status.throttled} tone='var(--mui-palette-warning-main, #ffa726)' />}
                label={globalize.translate(status.throttled ? 'JellyboostArchiveThrottled' : 'JellyboostArchiveNotThrottled')}
            />
        </Stack>

        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' } }}>
            {status.sts.map(volume => (
                <DiskBar key={volume.path} title={globalize.translate('JellyboostArchiveSts')} volume={volume} marginGB={marginGB} />
            ))}
            {status.lts && <DiskBar title={globalize.translate('JellyboostArchiveLts')} volume={status.lts} />}
        </Box>

        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
            {FILE_STATES.map(state => (
                <Stat key={state} label={tierLabel(state)} value={status.fileStates[state] ?? 0} dim />
            ))}
            <Stat label={globalize.translate('JellyboostArchiveReaders')} value={status.activeReaders} />
            <Stat label={globalize.translate('JellyboostArchivePendingDeletes')} value={status.pendingLtsDeletes} />
        </Box>
    </Stack>
);
