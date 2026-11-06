import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { formatBytes } from 'jellyboost/discover/format';
import { useGrabSeeding, useStopSeeding } from 'jellyboost/grab/hooks';
import type { GrabDeluge, GrabTorrent } from 'jellyboost/grab/types';

import { type Confirmation, ConfirmDialog } from './ConfirmDialog';
import { Indexer } from './shared';

const DelugeLine: FC<{ deluge: GrabDeluge | null }> = ({ deluge }) => {
    if (!deluge?.connected) return <Alert severity='warning'>{globalize.translate('JellyboostGrabDelugeDown')}</Alert>;

    const lowSpace = deluge.freeGb < deluge.minFreeGb;
    return (
        <Stack direction='row' useFlexGap sx={{ flexWrap: 'wrap', columnGap: 3, rowGap: 0.5 }}>
            <Typography variant='body2'>
                {globalize.translate('JellyboostGrabDelugeSeeding', deluge.seeding, deluge.maxActiveSeeding)}
            </Typography>
            <Typography variant='body2' color='text.secondary'>{globalize.translate('JellyboostGrabDelugeQueued', deluge.queued)}</Typography>
            <Typography variant='body2' color={lowSpace ? 'error' : 'text.secondary'}>
                {globalize.translate('JellyboostGrabDelugeFree', deluge.freeGb.toFixed(1), deluge.minFreeGb)}
            </Typography>
        </Stack>
    );
};

const TorrentRow: FC<{ torrent: GrabTorrent, busy: boolean, onStop: (torrent: GrabTorrent) => void }> = ({ torrent, busy, onStop }) => {
    const stop = useCallback(() => onStop(torrent), [ torrent, onStop ]);

    return (
        <TableRow hover>
            <TableCell sx={{ maxWidth: 240, overflowWrap: 'anywhere' }}>
                <Typography variant='body2' sx={{ fontWeight: 600 }}>{torrent.titleName}</Typography>
                {torrent.episodes && <Typography variant='caption' color='text.secondary'>{torrent.episodes}</Typography>}
            </TableCell>
            <TableCell sx={{ maxWidth: 320, overflowWrap: 'anywhere' }}>
                <Typography variant='caption'>{torrent.release}</Typography>
            </TableCell>
            <TableCell><Indexer name={torrent.indexer} isPrivate={torrent.private} /></TableCell>
            <TableCell>{torrent.state}</TableCell>
            <TableCell align='right'>{torrent.ratio.toFixed(2)}</TableCell>
            <TableCell align='right' sx={{ whiteSpace: 'nowrap' }}>{globalize.translate('JellyboostGrabHours', torrent.seedingHours.toFixed(1))}</TableCell>
            <TableCell align='right' sx={{ whiteSpace: 'nowrap' }}>{formatBytes(torrent.uploaded)}</TableCell>
            <TableCell align='right' sx={{ whiteSpace: 'nowrap' }}>{formatBytes(torrent.size)}</TableCell>
            <TableCell>{globalize.translate(torrent.minimumMet ? 'Yes' : 'No')}</TableCell>
            <TableCell sx={{ maxWidth: 260 }}>
                <Typography variant='caption' color='text.secondary'>{torrent.status}</Typography>
            </TableCell>
            <TableCell>
                <Button size='small' variant='outlined' color='error' disabled={busy} onClick={stop}>
                    {globalize.translate('JellyboostGrabStopSeeding')}
                </Button>
            </TableCell>
        </TableRow>
    );
};

/** What Deluge seeds: ratio and hours matter on private trackers, so stopping early is warned about. */
export const SeedingSection: FC = () => {
    const [ confirmation, setConfirmation ] = useState<Confirmation | null>(null);
    const seeding = useGrabSeeding();
    const stop = useStopSeeding();
    const { mutate } = stop;

    const onClose = useCallback(() => setConfirmation(null), []);
    const onStop = useCallback((torrent: GrabTorrent) => {
        const risky = torrent.private && !torrent.minimumMet;
        setConfirmation({
            title: globalize.translate('JellyboostGrabStopSeeding'),
            text: globalize.translate(risky ? 'JellyboostGrabStopSeedingPrivate' : 'JellyboostGrabStopSeedingConfirm', torrent.release),
            confirmLabel: globalize.translate('JellyboostGrabStopSeeding'),
            onConfirm: () => mutate(torrent.downloadId)
        });
    }, [ mutate ]);

    const torrents = seeding.data?.torrents ?? [];
    const error = stop.error ?? (seeding.isError ? seeding.error : null);

    return (
        <Stack spacing={2}>
            {seeding.data && <DelugeLine deluge={seeding.data.deluge} />}
            {error && <Alert severity='error'>{error.message}</Alert>}
            {torrents.length === 0 ? (
                !seeding.isPending && <Typography color='text.secondary'>{globalize.translate('JellyboostGrabNoSeeding')}</Typography>
            ) : (
                <TableContainer>
                    <Table size='small'>
                        <TableHead>
                            <TableRow>
                                <TableCell>{globalize.translate('LabelTitle')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColRelease')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColIndexer')}</TableCell>
                                <TableCell>{globalize.translate('LabelStatus')}</TableCell>
                                <TableCell align='right'>{globalize.translate('JellyboostGrabColRatio')}</TableCell>
                                <TableCell align='right'>{globalize.translate('JellyboostGrabColSeedingTime')}</TableCell>
                                <TableCell align='right'>{globalize.translate('JellyboostGrabColUploaded')}</TableCell>
                                <TableCell align='right'>{globalize.translate('LabelSize')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColMinimumMet')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColSeedStatus')}</TableCell>
                                <TableCell />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {torrents.map(torrent => (
                                <TorrentRow key={torrent.downloadId} torrent={torrent} busy={stop.isPending} onStop={onStop} />
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
            <ConfirmDialog confirmation={confirmation} onClose={onClose} />
        </Stack>
    );
};
