import Add from '@mui/icons-material/Add';
import Close from '@mui/icons-material/Close';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useMutation } from '@tanstack/react-query';
import React, { type FC, useCallback, useEffect, useMemo, useState } from 'react';

import { appRouter } from 'components/router/appRouter';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';

import { discoverApi } from 'jellyboost/discover/client';
import { downloadStatusLabel, tmdbImage } from 'jellyboost/discover/format';
import { useDetails, useLive } from 'jellyboost/discover/hooks';
import { formatPercent, isRequestableSeason, itemKey } from 'jellyboost/discover/status';
import type { DetailsResponse, DiscoverItem, DownloadInfo, ItemStatus, SeasonInfo } from 'jellyboost/discover/types';

import DownloadPanel from './DownloadPanel';
import RequestPanel from './RequestPanel';
import SeasonCheckbox, { toggleSeason } from './SeasonCheckbox';

const STATUS_COLOR = {
    available: 'success',
    partial: 'success',
    requested: 'info',
    missing: 'default'
} as const;

const STATUS_KEY: Record<ItemStatus, string> = {
    available: 'JellyboostAvailable',
    partial: 'JellyboostPartial',
    requested: 'JellyboostRequested',
    missing: 'JellyboostMissing'
};

const seasonNote = (season: SeasonInfo, download: DownloadInfo | null | undefined): string => {
    const parts = season.episodeCount ? [ globalize.translate('JellyboostEpisodes', season.episodeCount) ] : [];
    const entry = download?.entries.find(e => e.seasons.includes(season.seasonNumber));
    if (entry) parts.push(`${downloadStatusLabel(entry.status)} ${formatPercent(entry.progress)}`);
    else if (season.status !== 'missing') parts.push(globalize.translate(STATUS_KEY[season.status]));
    return parts.join(' · ');
};

const seasonLabel = (season: SeasonInfo, download: DownloadInfo | null | undefined) => (
    <>
        {season.name || globalize.translate('JellyboostSeason', season.seasonNumber)}
        {' '}
        <Typography component='span' variant='caption' sx={{ opacity: 0.7 }}>
            {seasonNote(season, download)}
        </Typography>
    </>
);

const requestLabelFor = (item: DiscoverItem, pending: boolean, seasons: number): string => {
    if (pending) return globalize.translate('JellyboostRequesting');
    if (item.mediaType === 'tv') return globalize.translate('JellyboostRequestSeasons', seasons);
    return globalize.translate('JellyboostRequest');
};

interface TitleDialogProps {
    /** The card that was opened: shown at once, until the details arrive. */
    item: DiscoverItem
    canRequest: boolean
    onClose: () => void
}

/** Overview, season picker, Request, Play and Search again for one title. */
const TitleDialog: FC<TitleDialogProps> = ({ item: opened, canRequest, onClose }) => {
    const live = useLive();
    const { noteStatus, refresh } = live;
    const detailsQuery = useDetails(opened.mediaType, opened.tmdbId);
    const loading = detailsQuery.isPending;
    const details: DetailsResponse = detailsQuery.data ?? {
        item: opened,
        tagline: null,
        genres: [],
        runtime: null,
        providers: [],
        seasons: []
    };
    // the live status wins over the details, which were cached when the title was opened
    const item = live.apply({ ...details.item, rank: opened.rank });
    const key = itemKey(item);

    // pre-checked: whole seasons missing; seasons Jellyfin partly has are opt-in
    const [ picked, setPicked ] = useState<number[]>([]);
    const seasonsKey = details.seasons.map(s => `${s.seasonNumber}:${s.status}`).join(',');
    useEffect(() => {
        setPicked(details.seasons.filter(s => s.status === 'missing').map(s => s.seasonNumber));
    }, [ seasonsKey ]); // eslint-disable-line react-hooks/exhaustive-deps

    const openSeasons = details.seasons.filter(s => isRequestableSeason(s.status));
    const hasSomethingToRequest = item.mediaType === 'movie' ? item.status === 'missing' : openSeasons.length > 0;
    const requestable = !loading && canRequest && hasSomethingToRequest;

    const request = useMutation({
        mutationFn: () => discoverApi.request({
            mediaType: item.mediaType,
            tmdbId: item.tmdbId,
            seasons: item.mediaType === 'tv' ? picked : null
        }),
        onSuccess: () => {
            noteStatus(key, 'requested');
            setPicked([]);
            void refresh();
        }
    });
    const { mutate: sendRequest } = request;
    const onRequest = useCallback(() => sendRequest(), [ sendRequest ]);
    const onToggle = useCallback((season: number, checked: boolean) => {
        setPicked(prev => toggleSeason(prev, season, checked));
    }, []);
    const onSearched = useCallback(() => {
        void refresh();
    }, [ refresh ]);
    const play = useCallback(() => {
        onClose();
        if (item.jellyfinId) appRouter.showItem(item.jellyfinId, ServerConnections.currentApiClient()?.serverId());
    }, [ onClose, item.jellyfinId ]);

    const backdrop = tmdbImage(item.backdropPath, 'w1280');
    const poster = tmdbImage(item.posterPath, 'w342');
    const meta = useMemo(() => [
        item.year ? String(item.year) : null,
        globalize.translate(item.mediaType === 'tv' ? 'JellyboostTv' : 'JellyboostMovie'),
        details.runtime ? globalize.translate('JellyboostRuntimeMinutes', details.runtime) : null,
        details.genres.slice(0, 3).join(', ') || null
    ].filter(Boolean).join(' · '), [ item.year, item.mediaType, details.runtime, details.genres ]);

    const requested = request.isSuccess;
    const canPick = (season: SeasonInfo) => canRequest && !requested && isRequestableSeason(season.status);

    let statusPanel = null;
    if (item.download) {
        statusPanel = <DownloadPanel download={item.download} />;
    } else if (item.request) {
        statusPanel = (
            <RequestPanel
                key={item.request.seasons.join(',')}
                request={item.request}
                canRequest={canRequest}
                item={item}
                onSearched={onSearched}
            />
        );
    }

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth='md' scroll='body'>
            <Box
                sx={{
                    height: { xs: '9em', sm: '14em' },
                    backgroundImage: backdrop ?
                        `linear-gradient(to bottom, transparent 40%, var(--mui-palette-background-paper)), url(${backdrop})` :
                        undefined,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center top'
                }}
            />
            <IconButton
                aria-label={globalize.translate('ButtonClose')}
                onClick={onClose}
                sx={{ position: 'absolute', top: 8, right: 8, bgcolor: 'rgba(0, 0, 0, 0.5)', color: '#fff' }}
            >
                <Close />
            </IconButton>
            <Stack direction='row' spacing={3} sx={{ p: 3, mt: { xs: -4, sm: -10 }, position: 'relative' }}>
                {poster && (
                    <Box
                        component='img'
                        src={poster}
                        alt=''
                        sx={{ width: { xs: '7em', sm: '11em' }, alignSelf: 'flex-start', borderRadius: 1, boxShadow: 6 }}
                    />
                )}
                <Stack spacing={1} sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant='h5' component='h2'>{item.title}</Typography>
                    <Typography variant='body2' sx={{ opacity: 0.7 }}>{meta}</Typography>
                    <Stack direction='row' useFlexGap spacing={0.5} sx={{ flexWrap: 'wrap' }}>
                        <Chip
                            size='small'
                            color={STATUS_COLOR[item.status]}
                            label={globalize.translate(STATUS_KEY[item.status])}
                        />
                        {details.providers.map(p => <Chip key={p} size='small' variant='outlined' label={p} />)}
                    </Stack>

                    {statusPanel}

                    {item.mediaType === 'tv' && details.seasons.length > 0 && (
                        <Stack>
                            {details.seasons.map(season => (
                                <SeasonCheckbox
                                    key={season.seasonNumber}
                                    season={season.seasonNumber}
                                    label={seasonLabel(season, item.download)}
                                    checked={picked.includes(season.seasonNumber)}
                                    disabled={!canPick(season)}
                                    onToggle={onToggle}
                                />
                            ))}
                        </Stack>
                    )}

                    <Stack direction='row' useFlexGap spacing={1} sx={{ flexWrap: 'wrap', alignItems: 'center', pt: 0.5 }}>
                        {item.jellyfinId && (
                            <Button variant='contained' startIcon={<PlayArrow />} onClick={play}>
                                {globalize.translate('JellyboostPlay')}
                            </Button>
                        )}
                        {requestable && !requested && (
                            <Button
                                variant={item.jellyfinId ? 'outlined' : 'contained'}
                                startIcon={<Add />}
                                disabled={request.isPending || (item.mediaType === 'tv' && !picked.length)}
                                onClick={onRequest}
                            >
                                {requestLabelFor(item, request.isPending, picked.length)}
                            </Button>
                        )}
                    </Stack>
                    {requested && <Alert severity='success'>{globalize.translate('JellyboostRequestedOk')}</Alert>}
                    {request.isError && <Alert severity='error'>{request.error.message}</Alert>}
                    {!canRequest && !loading && item.status === 'missing' && (
                        <Typography variant='body2' sx={{ opacity: 0.7 }}>
                            {globalize.translate('JellyboostNotAllowed')}
                        </Typography>
                    )}

                    {details.tagline && (
                        <Typography variant='body2' sx={{ fontStyle: 'italic', opacity: 0.8 }}>{details.tagline}</Typography>
                    )}
                    {item.overview && <Typography variant='body1'>{item.overview}</Typography>}
                </Stack>
            </Stack>
        </Dialog>
    );
};

export default TitleDialog;
