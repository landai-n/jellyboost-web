import EventIcon from '@mui/icons-material/Event';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import SearchIcon from '@mui/icons-material/Search';
import { useMutation } from '@tanstack/react-query';
import classNames from 'classnames';
import React, { type FC, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { discoverApi } from 'jellyboost/discover/client';
import { requestLabel } from 'jellyboost/discover/format';
import type { DiscoverItem, RequestInfo } from 'jellyboost/discover/types';
import { formatDateTime } from 'jellyboost/locale';

import Checklist from './Checklist';
import { ErrorBanner } from './DiscoverRows';

const REQUEST_ICON = { unreleased: EventIcon, searching: SearchIcon, notFound: InfoOutlined } as const;

const HINT_KEYS: Partial<Record<RequestInfo['state'], string>> = {
    notFound: 'JellyboostRqNotFoundHint',
    unreleased: 'JellyboostRqUnreleasedHint'
};

/** "Requested by Sam on October 3", or "Requested on October 3" when nobody asked through Discover. */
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
    onSearched: (message: string) => void
}

/**
 * Where a request stands (Jellyboost Design System, RequestPanel), for a title asked for but not
 * downloading yet: one head line, who asked and when, what happens next. A title not found yet is a
 * waiting state, in the neutral box; users who may request can search again, picking the seasons.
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
        onSuccess: () => onSearched(manySeasons ?
            globalize.translate('JellyboostSearchingAgainSeasons', picked.length) :
            globalize.translate('JellyboostSearchingAgain'))
    });
    const { mutate } = search;
    const onSearch = useCallback(() => mutate(), [ mutate ]);

    const Icon = REQUEST_ICON[request.state];
    const hintKey = HINT_KEYS[request.state];
    const who = requestedBy(request);
    const canRetry = canRequest && request.state === 'notFound';
    const disabled = search.isPending || (manySeasons && !picked.length);

    return (
        <div className='jbd-info-box'>
            <div className='jbd-info-head'>
                <Icon aria-hidden='true' />
                {requestLabel(request)}
            </div>
            {who && <div className='jbd-hint'>{who}</div>}
            {hintKey && <div className='jbd-hint'>{globalize.translate(hintKey)}</div>}
            {canRetry && manySeasons && (
                <Checklist
                    options={request.seasons.map(n => ({ value: n, label: globalize.translate('JellyboostSeason', n) }))}
                    picked={picked}
                    onChange={setPicked}
                />
            )}
            {search.isError && <ErrorBanner message={search.error.message} />}
            {canRetry && (
                <div>
                    <button
                        type='button'
                        className={classNames('jbd-btn jbd-btn-ghost jbd-btn-sm', { disabled })}
                        disabled={disabled}
                        onClick={onSearch}
                    >
                        <SearchIcon aria-hidden='true' />
                        {globalize.translate('JellyboostSearchAgain')}
                    </button>
                </div>
            )}
        </div>
    );
};

export default RequestPanel;
