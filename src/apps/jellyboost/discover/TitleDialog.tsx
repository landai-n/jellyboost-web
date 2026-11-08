import Add from '@mui/icons-material/Add';
import Close from '@mui/icons-material/Close';
import LibraryAddCheck from '@mui/icons-material/LibraryAddCheck';
import PlayArrow from '@mui/icons-material/PlayArrow';
import RemoveCircleOutline from '@mui/icons-material/RemoveCircleOutline';
import Schedule from '@mui/icons-material/Schedule';
import Dialog from '@mui/material/Dialog';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useMutation } from '@tanstack/react-query';
import classNames from 'classnames';
import React, { type FC, useCallback, useEffect, useMemo, useState } from 'react';

import globalize from 'lib/globalize';

import { discoverApi, discoverPoster } from 'jellyboost/discover/client';
import { downloadStatusLabel, tmdbImage } from 'jellyboost/discover/format';
import { useDetails, useLive } from 'jellyboost/discover/hooks';
import { formatPercent, isRequestableSeason, itemKey } from 'jellyboost/discover/status';
import type { DetailsResponse, DiscoverItem, DownloadInfo, ItemStatus, SeasonInfo } from 'jellyboost/discover/types';
import { uiLocale } from 'jellyboost/locale';

import Checklist, { type ChecklistOption } from './Checklist';
import { ErrorBanner } from './DiscoverRows';
import DownloadPanel from './DownloadPanel';
import { playOnJellyfin } from './play';
import RequestPanel from './RequestPanel';
import Snackbar from './Snackbar';

import './page.scss';

const STATUS_KEY: Record<ItemStatus, string> = {
    available: 'JellyboostAvailable',
    partial: 'JellyboostPartial',
    requested: 'JellyboostRequested',
    missing: 'JellyboostMissing'
};

const STATUS_ICON: Record<ItemStatus, typeof Schedule> = {
    available: LibraryAddCheck,
    partial: LibraryAddCheck,
    requested: Schedule,
    missing: RemoveCircleOutline
};

/** "1 season", "4 seasons", "10 episodes"... the strings have no plural forms, so the one is its own string. */
const counted = (n: number, one: string, many: string) => (n === 1 ? globalize.translate(one) : globalize.translate(many, n));

const seasonHint = (season: SeasonInfo, download: DownloadInfo | null | undefined): string => {
    const parts = season.episodeCount ? [ counted(season.episodeCount, 'JellyboostOneEpisode', 'JellyboostEpisodes') ] : [];
    const entry = download?.entries.find(e => e.seasons.includes(season.seasonNumber));
    if (entry) parts.push(`${downloadStatusLabel(entry.status)} ${formatPercent(entry.progress, uiLocale())}`);
    else if (season.status !== 'missing') parts.push(globalize.translate(STATUS_KEY[season.status]));
    return parts.join(' · ');
};

interface TitleDialogProps {
    /** The card that was opened: drawn at once, until the details arrive. */
    item: DiscoverItem
    canRequest: boolean
    onClose: () => void
}

/**
 * Everything about one title (Jellyboost Design System, TitleDialog): what it is, whether Jellyfin has
 * it, where it streams, and the one thing to do next: play it, request it, or follow its request or
 * download. Full screen on phones.
 */
const TitleDialog: FC<TitleDialogProps> = ({ item: opened, canRequest, onClose }) => {
    const live = useLive();
    const { noteStatus, refresh } = live;
    const sheet = useMediaQuery('(max-width: 640px)');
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
    const [ snack, setSnack ] = useState<string | null>(null);
    const clearSnack = useCallback(() => setSnack(null), []);

    // ticked: whole seasons missing; seasons Jellyfin partly has are opt-in
    const [ picked, setPicked ] = useState<number[]>([]);
    const seasonsKey = details.seasons.map(s => `${s.seasonNumber}:${s.status}`).join(',');
    useEffect(() => {
        setPicked(details.seasons.filter(s => s.status === 'missing').map(s => s.seasonNumber));
    }, [ seasonsKey ]); // eslint-disable-line react-hooks/exhaustive-deps

    const isTv = item.mediaType === 'tv';
    const openSeasons = details.seasons.filter(s => isRequestableSeason(s.status));
    const hasSomethingToRequest = isTv ? openSeasons.length > 0 : item.status === 'missing';

    const request = useMutation({
        mutationFn: () => discoverApi.request({
            mediaType: item.mediaType,
            tmdbId: item.tmdbId,
            seasons: isTv ? picked : null
        }),
        onSuccess: () => {
            setSnack(isTv ?
                counted(picked.length, 'JellyboostRequestedOneSeason', 'JellyboostRequestedSeasons') :
                globalize.translate('JellyboostRequestedOk'));
            noteStatus(key, 'requested');
            setPicked([]);
            void refresh();
        }
    });
    const { mutate: sendRequest } = request;
    const requested = request.isSuccess;
    const showRequest = !loading && canRequest && hasSomethingToRequest && !requested;

    const onRequest = useCallback(() => sendRequest(), [ sendRequest ]);
    const onSearched = useCallback((message: string) => {
        setSnack(message);
        void refresh();
    }, [ refresh ]);
    const play = useCallback(() => {
        onClose();
        playOnJellyfin(item);
    }, [ onClose, item ]);

    const backdrop = tmdbImage(item.backdropPath, 'w1280');
    const poster = discoverPoster(item);
    // "2017 · Series · 4 seasons", then the genres on their own
    const facts = useMemo(() => [
        item.year ? String(item.year) : null,
        globalize.translate(isTv ? 'JellyboostTv' : 'JellyboostMovie'),
        isTv && details.seasons.length ? counted(details.seasons.length, 'JellyboostOneSeason', 'JellyboostSeasons') : null,
        !isTv && details.runtime ? globalize.translate('JellyboostRuntimeMinutes', details.runtime) : null
    ].filter(Boolean).join(' · '), [ item.year, isTv, details.runtime, details.seasons.length ]);
    const genres = details.genres.slice(0, 3).join(', ');

    const seasonOptions: ChecklistOption[] = details.seasons.map(season => ({
        value: season.seasonNumber,
        label: season.name || globalize.translate('JellyboostSeason', season.seasonNumber),
        hint: seasonHint(season, item.download),
        disabled: !isRequestableSeason(season.status)
    }));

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

    const StateIcon = STATUS_ICON[item.status];
    const requestDisabled = request.isPending || (isTv && !picked.length);
    let requestText = globalize.translate('JellyboostRequest');
    if (request.isPending) requestText = globalize.translate('JellyboostRequesting');
    else if (isTv) requestText = counted(picked.length || openSeasons.length, 'JellyboostRequestOneSeason', 'JellyboostRequestSeasons');

    return (
        <Dialog
            open
            fullScreen={sheet}
            onClose={onClose}
            className={classNames('jbd-dialog-root', { sheet })}
            slotProps={{ paper: { className: classNames('jbd-dialog', { sheet }) } }}
        >
            <div className='jbd-dialog-hero' style={backdrop ? { backgroundImage: `url('${backdrop}')` } : undefined}>
                <button type='button' className='jbd-icon-btn jbd-close' aria-label={globalize.translate('ButtonClose')} onClick={onClose}>
                    <Close aria-hidden='true' />
                </button>
            </div>
            <div className='jbd-dialog-main'>
                <div className={classNames('jbd-art jbd-dialog-poster', { 'jbd-art-empty': !poster })}>
                    {poster ? <img src={poster} alt='' /> : <span className='jbd-art-title'>{item.title}</span>}
                </div>
                <div className='jbd-dialog-info'>
                    <div>
                        <h2 className='jbd-dialog-title'>{item.title}</h2>
                        <div className='jbd-meta'>
                            <span>{facts}</span>
                            {genres && <span>{genres}</span>}
                        </div>
                    </div>
                    <div className='jbd-state'>
                        <StateIcon aria-hidden='true' />
                        <span>{globalize.translate(STATUS_KEY[item.status])}</span>
                        {details.providers.map(p => <span key={p} className='jbd-pill'>{p}</span>)}
                    </div>

                    {statusPanel}

                    {isTv && showRequest && seasonOptions.length > 0 && (
                        <div className='jbd-seasons'>
                            <div className='jbd-eyebrow'>{globalize.translate('JellyboostSeasonsToRequest')}</div>
                            <Checklist options={seasonOptions} picked={picked} onChange={setPicked} />
                        </div>
                    )}

                    {request.isError && <ErrorBanner message={request.error.message} />}

                    {(showRequest || item.jellyfinId) && (
                        <div className='jbd-actions'>
                            {showRequest && (
                                <button
                                    type='button'
                                    className={classNames('jbd-btn jbd-btn-primary', { disabled: requestDisabled })}
                                    disabled={requestDisabled}
                                    onClick={onRequest}
                                >
                                    <Add aria-hidden='true' />
                                    {requestText}
                                </button>
                            )}
                            {item.jellyfinId && (
                                <button
                                    type='button'
                                    className={classNames('jbd-btn', showRequest ? 'jbd-btn-ghost' : 'jbd-btn-primary')}
                                    onClick={play}
                                >
                                    <PlayArrow aria-hidden='true' />
                                    {globalize.translate('JellyboostPlay')}
                                </button>
                            )}
                        </div>
                    )}
                    {!canRequest && !loading && hasSomethingToRequest && (
                        <div className='jbd-hint'>{globalize.translate('JellyboostNotAllowed')}</div>
                    )}

                    {item.overview && <p className='jbd-prose'>{item.overview}</p>}
                </div>
            </div>
            {snack && <Snackbar message={snack} onDone={clearSnack} />}
        </Dialog>
    );
};

export default TitleDialog;
