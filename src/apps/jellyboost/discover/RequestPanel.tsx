import EventIcon from '@mui/icons-material/Event';
import Refresh from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import SearchOff from '@mui/icons-material/SearchOff';
import { useMutation } from '@tanstack/react-query';
import React, { type FC, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { discoverApi } from 'jellyboost/discover/client';
import { requestLabel } from 'jellyboost/discover/format';
import type { DiscoverItem, RequestInfo } from 'jellyboost/discover/types';
import { formatDateTime } from 'jellyboost/locale';

import './discover.scss';
import SeasonCheckbox, { toggleSeason } from './SeasonCheckbox';

const REQUEST_ICON = { unreleased: EventIcon, searching: SearchIcon, notFound: SearchOff } as const;

const HINT_KEYS: Partial<Record<RequestInfo['state'], string>> = {
    notFound: 'JellyboostRqNotFoundHint',
    unreleased: 'JellyboostRqUnreleasedHint'
};

/** "requested by X on 3 October", or without X when Radarr/Sonarr did not record who asked. */
function requestedBy(request: RequestInfo): string | null {
    if (!request.requestedAt) return null;

    const when = formatDateTime(request.requestedAt, { day: 'numeric', month: 'long' });
    return request.requestedBy ?
        globalize.translate('JellyboostRqBy', request.requestedBy, when) :
        globalize.translate('JellyboostRqOn', when);
}

interface RequestPanelProps {
    request: RequestInfo
    canRequest: boolean
    item: DiscoverItem
    onSearched: () => void
}

/**
 * Where a request stands, who asked and when, and what happens next; with a "Search again" button
 * on titles not found (and a checkbox per season to pick which ones are searched).
 */
const RequestPanel: FC<RequestPanelProps> = ({ request, canRequest, item, onSearched }) => {
    const [ picked, setPicked ] = useState<number[]>(request.seasons);
    const manySeasons = request.seasons.length > 1;

    const search = useMutation({
        mutationFn: () => discoverApi.searchAgain({
            mediaType: item.mediaType,
            tmdbId: item.tmdbId,
            seasons: manySeasons ? picked : null
        }),
        onSuccess: onSearched
    });
    const { mutate } = search;
    const onSearch = useCallback(() => mutate(), [ mutate ]);
    const onToggle = useCallback((season: number, checked: boolean) => {
        setPicked(prev => toggleSeason(prev, season, checked));
    }, []);

    const Icon = REQUEST_ICON[request.state];
    const hintKey = HINT_KEYS[request.state];
    const who = requestedBy(request);
    const canRetry = canRequest && request.state === 'notFound';

    return (
        <div className={`dscv-dlpanel dscv-reqpanel ${request.state}`}>
            <div className='dscv-dlhead'>
                <Icon aria-hidden='true' />
                {requestLabel(request)}
            </div>
            {who && <div className='dscv-note'>{who}</div>}
            {hintKey && <div className='dscv-note'>{globalize.translate(hintKey)}</div>}
            {canRetry && manySeasons && (
                <div className='dscv-seasons dscv-retry-seasons'>
                    {request.seasons.map(n => (
                        <SeasonCheckbox
                            key={n}
                            season={n}
                            label={globalize.translate('JellyboostSeason', n)}
                            checked={picked.includes(n)}
                            onToggle={onToggle}
                        />
                    ))}
                </div>
            )}
            {canRetry && (
                <button
                    type='button'
                    className='dscv-btn dscv-retry'
                    disabled={search.isPending || (manySeasons && !picked.length)}
                    onClick={onSearch}
                >
                    <Refresh aria-hidden='true' />
                    {globalize.translate('JellyboostSearchAgain')}
                </button>
            )}
            {search.isSuccess && <div className='dscv-note'>{`✓ ${globalize.translate('JellyboostRqSearching')}`}</div>}
            {search.isError && <div className='dscv-note dscv-error'>{search.error.message}</div>}
        </div>
    );
};

export default RequestPanel;
