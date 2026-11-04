import Add from '@mui/icons-material/Add';
import Close from '@mui/icons-material/Close';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Dialog from '@mui/material/Dialog';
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
import { uiLocale } from 'jellyboost/locale';

import DownloadPanel from './DownloadPanel';
import RequestPanel from './RequestPanel';
import './discover.scss';
import SeasonCheckbox, { toggleSeason } from './SeasonCheckbox';

const STATUS_KEY: Record<ItemStatus, string> = {
    available: 'JellyboostAvailable',
    partial: 'JellyboostPartial',
    requested: 'JellyboostRequested',
    missing: 'JellyboostMissing'
};

const seasonNote = (season: SeasonInfo, download: DownloadInfo | null | undefined): string => {
    const parts = season.episodeCount ? [ globalize.translate('JellyboostEpisodes', season.episodeCount) ] : [];
    const entry = download?.entries.find(e => e.seasons.includes(season.seasonNumber));
    if (entry) parts.push(`${downloadStatusLabel(entry.status)} ${formatPercent(entry.progress, uiLocale())}`);
    else if (season.status !== 'missing') parts.push(globalize.translate(STATUS_KEY[season.status]));
    return parts.join(' · ');
};

const seasonLabel = (season: SeasonInfo, download: DownloadInfo | null | undefined) => (
    <>
        {season.name || globalize.translate('JellyboostSeason', season.seasonNumber)}
        {' '}
        <span className='dscv-note'>{seasonNote(season, download)}</span>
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
        <Dialog
            open
            onClose={onClose}
            className='dscv-root dscv-dialog-bg'
            slotProps={{ paper: { className: 'dscv-dialog' } }}
        >
            <div className='dscv-hero' style={backdrop ? { backgroundImage: `url('${backdrop}')` } : undefined} />
            <button type='button' className='dscv-iconbtn dscv-close' aria-label={globalize.translate('ButtonClose')} onClick={onClose}>
                <Close aria-hidden='true' />
            </button>
            <div className='dscv-main'>
                {poster && <img className='dscv-poster' src={poster} alt='' />}
                <div className='dscv-info'>
                    <h2>{item.title}</h2>
                    <div className='dscv-meta'>{meta}</div>
                    <div>
                        <span className={`dscv-chip ${item.status}`}>{globalize.translate(STATUS_KEY[item.status])}</span>
                        {details.providers.map(p => <span key={p} className='dscv-chip'>{p}</span>)}
                    </div>

                    {statusPanel}

                    {item.mediaType === 'tv' && details.seasons.length > 0 && (
                        <div className='dscv-seasons'>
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
                        </div>
                    )}

                    <div className='dscv-actions'>
                        {item.jellyfinId && (
                            <button type='button' className='dscv-btn primary dscv-play' onClick={play}>
                                <PlayArrow aria-hidden='true' />
                                {globalize.translate('JellyboostPlay')}
                            </button>
                        )}
                        {requestable && !requested && (
                            <button
                                type='button'
                                className={`dscv-btn ${item.jellyfinId ? '' : 'primary'} dscv-request`}
                                disabled={request.isPending || (item.mediaType === 'tv' && !picked.length)}
                                onClick={onRequest}
                            >
                                <Add aria-hidden='true' />
                                {requestLabelFor(item, request.isPending, picked.length)}
                            </button>
                        )}
                        {requested && <span className='dscv-note'>{`✓ ${globalize.translate('JellyboostRequestedOk')}`}</span>}
                        {request.isError && <span className='dscv-note dscv-error'>{request.error.message}</span>}
                    </div>
                    {!canRequest && !loading && item.status === 'missing' && (
                        <p className='dscv-note'>{globalize.translate('JellyboostNotAllowed')}</p>
                    )}

                    {details.tagline && <p className='dscv-tagline'>{details.tagline}</p>}
                    <p className='dscv-overview'>{item.overview ?? ''}</p>
                </div>
            </div>
        </Dialog>
    );
};

export default TitleDialog;
