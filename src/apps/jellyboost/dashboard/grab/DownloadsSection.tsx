import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { formatDuration } from 'jellyboost/archive/helpers';
import { formatBytes } from 'jellyboost/discover/format';
import { useCancelDownload, useGrabDownloads } from 'jellyboost/grab/hooks';
import { canCancelDownload } from 'jellyboost/grab/helpers';
import type { GrabDownload } from 'jellyboost/grab/types';

import { type Confirmation, ConfirmDialog } from './ConfirmDialog';
import { downloadStateLabel, purposeLabel } from './labels';
import { Indexer, Percent } from './shared';

interface RowProps {
    download: GrabDownload
    busy: boolean
    onCancel: (download: GrabDownload, blocklist: boolean) => void
}

const DownloadRow: FC<RowProps> = ({ download, busy, onCancel }) => {
    const cancel = useCallback(() => onCancel(download, false), [ download, onCancel ]);
    const blocklist = useCallback(() => onCancel(download, true), [ download, onCancel ]);
    const active = download.state === 'downloading';

    return (
        <TableRow hover>
            <TableCell sx={{ maxWidth: 240, overflowWrap: 'anywhere' }}>
                <Typography variant='body2' sx={{ fontWeight: 600 }}>{download.titleName}</Typography>
                {download.episodes && <Typography variant='caption' color='text.secondary'>{download.episodes}</Typography>}
            </TableCell>
            <TableCell sx={{ maxWidth: 320, overflowWrap: 'anywhere' }}>
                <Typography variant='caption'>{download.title}</Typography>
            </TableCell>
            <TableCell><Indexer name={download.indexer} isPrivate={download.private} /></TableCell>
            <TableCell>{purposeLabel(download.purpose)}</TableCell>
            <TableCell>
                <Typography variant='body2' color={download.state === 'failed' || download.state === 'rejected' ? 'error' : undefined}>
                    {downloadStateLabel(download.state)}
                </Typography>
                {download.error && <Typography variant='caption' color='error' sx={{ overflowWrap: 'anywhere' }}>{download.error}</Typography>}
            </TableCell>
            <TableCell><Percent value={download.progress} /></TableCell>
            <TableCell align='right' sx={{ whiteSpace: 'nowrap' }}>{canCancelDownload(download.state) ? formatBytes(download.sizeLeft) : ''}</TableCell>
            <TableCell align='right' sx={{ whiteSpace: 'nowrap' }}>{active && download.rate > 0 ? globalize.translate('JellyboostGrabPerSecond', formatBytes(download.rate)) : ''}</TableCell>
            <TableCell align='right' sx={{ whiteSpace: 'nowrap' }}>{active && download.eta > 0 ? formatDuration(download.eta) : ''}</TableCell>
            <TableCell>{download.expectedTierLabel}</TableCell>
            <TableCell>
                {canCancelDownload(download.state) && (
                    <Stack direction='row' useFlexGap sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                        <Button size='small' variant='outlined' color='error' disabled={busy} onClick={cancel}>
                            {globalize.translate('ButtonCancel')}
                        </Button>
                        <Button size='small' variant='outlined' color='error' disabled={busy} onClick={blocklist}>
                            {globalize.translate('JellyboostGrabCancelBlocklist')}
                        </Button>
                    </Stack>
                )}
            </TableCell>
        </TableRow>
    );
};

/** The downloads grab runs, refreshed every 10 s; a switch adds the recent finished ones. */
export const DownloadsSection: FC = () => {
    const [ showFinished, setShowFinished ] = useState(false);
    const [ confirmation, setConfirmation ] = useState<Confirmation | null>(null);
    const downloads = useGrabDownloads(showFinished);
    const cancel = useCancelDownload();
    const { mutate } = cancel;

    const onShowFinished = useCallback((e: ChangeEvent<HTMLInputElement>) => setShowFinished(e.target.checked), []);
    const onClose = useCallback(() => setConfirmation(null), []);
    const onCancel = useCallback((download: GrabDownload, blocklist: boolean) => {
        const name = download.episodes ? `${download.titleName} ${download.episodes}` : download.titleName;
        setConfirmation({
            title: globalize.translate(blocklist ? 'JellyboostGrabCancelBlocklist' : 'ButtonCancel'),
            text: globalize.translate(blocklist ? 'JellyboostGrabCancelBlocklistConfirm' : 'JellyboostGrabCancelConfirm', name, download.title),
            confirmLabel: globalize.translate(blocklist ? 'JellyboostGrabCancelBlocklist' : 'ButtonCancel'),
            onConfirm: () => mutate({ id: download.id, blocklist })
        });
    }, [ mutate ]);

    const rows = downloads.data ?? [];
    const error = cancel.error ?? (downloads.isError ? downloads.error : null);

    return (
        <Stack spacing={2}>
            <FormControlLabel
                label={globalize.translate('JellyboostGrabShowFinished')}
                control={<Checkbox checked={showFinished} onChange={onShowFinished} />}
            />
            {error && <Alert severity='error'>{error.message}</Alert>}
            {rows.length === 0 ? (
                !downloads.isPending && <Typography color='text.secondary'>{globalize.translate('JellyboostGrabNoDownloads')}</Typography>
            ) : (
                <TableContainer>
                    <Table size='small'>
                        <TableHead>
                            <TableRow>
                                <TableCell>{globalize.translate('LabelTitle')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColRelease')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColIndexer')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColPurpose')}</TableCell>
                                <TableCell>{globalize.translate('LabelStatus')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColProgress')}</TableCell>
                                <TableCell align='right'>{globalize.translate('JellyboostGrabColLeft')}</TableCell>
                                <TableCell align='right'>{globalize.translate('JellyboostGrabColRate')}</TableCell>
                                <TableCell align='right'>{globalize.translate('JellyboostGrabColEta')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColTier')}</TableCell>
                                <TableCell />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {rows.map(download => (
                                <DownloadRow key={download.id} download={download} busy={cancel.isPending} onCancel={onCancel} />
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
            <ConfirmDialog confirmation={confirmation} onClose={onClose} />
        </Stack>
    );
};
