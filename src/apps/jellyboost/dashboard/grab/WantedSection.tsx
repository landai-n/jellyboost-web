import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUp from '@mui/icons-material/KeyboardArrowUp';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Collapse from '@mui/material/Collapse';
import IconButton from '@mui/material/IconButton';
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

import { useCancelUpgrade, useGrabWanted, useSearchTitle, useStopTitle } from 'jellyboost/grab/hooks';
import type { GrabWanted, GrabWantedSeason } from 'jellyboost/grab/types';
import { formatDateTime } from 'jellyboost/locale';

import { type Confirmation, ConfirmDialog } from './ConfirmDialog';
import { kindLabel, titleWithYear } from './labels';

interface Actions {
    busy: boolean
    onStop: (title: GrabWanted, season?: number) => void
    onSearch: (title: GrabWanted) => void
    onCancelUpgrade: (title: GrabWanted) => void
}

const SeasonRow: FC<{ title: GrabWanted, season: GrabWantedSeason } & Pick<Actions, 'busy' | 'onStop'>> = ({ title, season, busy, onStop }) => {
    const stop = useCallback(() => onStop(title, season.season), [ title, season.season, onStop ]);

    return (
        <Stack direction='row' spacing={2} sx={{ alignItems: 'center', py: 0.5 }}>
            <Typography variant='body2' sx={{ minWidth: '9ch' }}>{globalize.translate('JellyboostGrabSeasonN', season.season)}</Typography>
            <Typography variant='body2' color='text.secondary' sx={{ flex: 1 }}>
                {globalize.translate('JellyboostGrabMissingUpgrades', season.missing, season.upgrades)}
            </Typography>
            <Button size='small' variant='outlined' color='error' disabled={busy} onClick={stop}>
                {globalize.translate('JellyboostGrabStopSeason')}
            </Button>
        </Stack>
    );
};

const WantedRow: FC<{ title: GrabWanted } & Actions> = ({ title, busy, onStop, onSearch, onCancelUpgrade }) => {
    const [ open, setOpen ] = useState(false);
    const toggle = useCallback(() => setOpen(prev => !prev), []);
    const stop = useCallback(() => onStop(title), [ title, onStop ]);
    const search = useCallback(() => onSearch(title), [ title, onSearch ]);
    const cancelUpgrade = useCallback(() => onCancelUpgrade(title), [ title, onCancelUpgrade ]);
    const expandable = title.kind === 'series' && title.seasons.length > 0;

    return (
        <>
            <TableRow hover sx={{ '& > td': { borderBottom: open ? 'unset' : undefined } }}>
                <TableCell padding='checkbox'>
                    {expandable && (
                        <IconButton size='small' aria-label={globalize.translate('JellyboostGrabSeasons')} aria-expanded={open} onClick={toggle}>
                            {open ? <KeyboardArrowUp /> : <KeyboardArrowDown />}
                        </IconButton>
                    )}
                </TableCell>
                <TableCell sx={{ maxWidth: 260, overflowWrap: 'anywhere' }}>{titleWithYear(title.name, title.year)}</TableCell>
                <TableCell>{kindLabel(title.kind)}</TableCell>
                <TableCell>{title.requestedBy ?? globalize.translate('JellyboostGrabFromLibrary')}</TableCell>
                <TableCell>{title.follow && <Chip size='small' variant='outlined' label={globalize.translate('JellyboostGrabFollow')} />}</TableCell>
                <TableCell align='right'>{title.missing}</TableCell>
                <TableCell align='right'>{title.upgrades}</TableCell>
                <TableCell align='right'>{title.downloads}</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(title.nextAt)}</TableCell>
                <TableCell sx={{ maxWidth: 240, overflowWrap: 'anywhere' }}>
                    <Typography variant='caption' color='text.secondary'>{title.lastOutcome}</Typography>
                </TableCell>
                <TableCell>
                    <Stack direction='row' useFlexGap sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                        <Button size='small' variant='outlined' disabled={busy} onClick={search}>
                            {globalize.translate('JellyboostGrabSearchNow')}
                        </Button>
                        {title.upgrades > 0 && (
                            <Button size='small' variant='outlined' disabled={busy} onClick={cancelUpgrade}>
                                {globalize.translate('JellyboostGrabCancelUpgrade')}
                            </Button>
                        )}
                        <Button size='small' variant='outlined' color='error' disabled={busy} onClick={stop}>
                            {globalize.translate('ButtonStop')}
                        </Button>
                    </Stack>
                </TableCell>
            </TableRow>
            {expandable && (
                <TableRow>
                    <TableCell colSpan={11} sx={{ py: 0 }}>
                        <Collapse in={open} timeout='auto' unmountOnExit>
                            <Stack sx={{ pl: 6, py: 1 }}>
                                {title.seasons.map(season => (
                                    <SeasonRow key={season.season} title={title} season={season} busy={busy} onStop={onStop} />
                                ))}
                            </Stack>
                        </Collapse>
                    </TableCell>
                </TableRow>
            )}
        </>
    );
};

/** What grab works on: something missing and wanted, an upgrade asked for, or a download running. */
export const WantedSection: FC = () => {
    const [ confirmation, setConfirmation ] = useState<Confirmation | null>(null);
    const wanted = useGrabWanted();
    const stop = useStopTitle();
    const search = useSearchTitle();
    const cancelUpgrade = useCancelUpgrade();
    const { mutate: stopTitle } = stop;
    const { mutate: searchTitle } = search;
    const { mutate: cancelTitleUpgrade } = cancelUpgrade;

    const onClose = useCallback(() => setConfirmation(null), []);
    const onStop = useCallback((title: GrabWanted, season?: number) => {
        const name = titleWithYear(title.name, title.year);
        setConfirmation(season === undefined ? {
            title: globalize.translate('JellyboostGrabStopTitle', name),
            text: globalize.translate('JellyboostGrabStopConfirm'),
            confirmLabel: globalize.translate('ButtonStop'),
            // a full stop also cancels the running downloads, as the confirmation says
            onConfirm: () => stopTitle({ id: title.titleId, downloads: true })
        } : {
            title: globalize.translate('JellyboostGrabStopSeasonTitle', name, season),
            text: globalize.translate('JellyboostGrabStopSeasonConfirm'),
            confirmLabel: globalize.translate('JellyboostGrabStopSeason'),
            onConfirm: () => stopTitle({ id: title.titleId, season })
        });
    }, [ stopTitle ]);
    const onSearch = useCallback((title: GrabWanted) => searchTitle({ id: title.titleId, download: true }), [ searchTitle ]);
    const onCancelUpgrade = useCallback((title: GrabWanted) => cancelTitleUpgrade(title.titleId), [ cancelTitleUpgrade ]);

    const rows = wanted.data ?? [];
    const busy = stop.isPending || search.isPending || cancelUpgrade.isPending;
    const error = stop.error ?? search.error ?? cancelUpgrade.error ?? (wanted.isError ? wanted.error : null);

    return (
        <Stack spacing={2}>
            {error && <Alert severity='error'>{error.message}</Alert>}
            {search.isSuccess && <Alert severity='success' onClose={search.reset}>{globalize.translate('JellyboostGrabSearchStarted')}</Alert>}
            {cancelUpgrade.isSuccess && <Alert severity='success' onClose={cancelUpgrade.reset}>{globalize.translate('JellyboostGrabUpgradeCancelled', cancelUpgrade.data.items)}</Alert>}
            {rows.length === 0 ? (
                !wanted.isPending && <Typography color='text.secondary'>{globalize.translate('JellyboostGrabNothingWanted')}</Typography>
            ) : (
                <TableContainer>
                    <Table size='small'>
                        <TableHead>
                            <TableRow>
                                <TableCell />
                                <TableCell>{globalize.translate('LabelName')}</TableCell>
                                <TableCell>{globalize.translate('LabelType')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColRequestedBy')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColFollow')}</TableCell>
                                <TableCell align='right'>{globalize.translate('JellyboostGrabColMissing')}</TableCell>
                                <TableCell align='right'>{globalize.translate('JellyboostGrabColUpgrades')}</TableCell>
                                <TableCell align='right'>{globalize.translate('JellyboostGrabColDownloads')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColNextSearch')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColLastOutcome')}</TableCell>
                                <TableCell />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {rows.map(title => (
                                <WantedRow
                                    key={title.titleId}
                                    title={title}
                                    busy={busy}
                                    onStop={onStop}
                                    onSearch={onSearch}
                                    onCancelUpgrade={onCancelUpgrade}
                                />
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
            <ConfirmDialog confirmation={confirmation} onClose={onClose} />
        </Stack>
    );
};
