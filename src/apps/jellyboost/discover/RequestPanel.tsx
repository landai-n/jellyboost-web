import EventIcon from '@mui/icons-material/Event';
import Refresh from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import SearchOff from '@mui/icons-material/SearchOff';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useMutation } from '@tanstack/react-query';
import React, { type FC, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { discoverApi } from 'jellyboost/discover/client';
import { requestLabel } from 'jellyboost/discover/format';
import type { DiscoverItem, RequestInfo } from 'jellyboost/discover/types';

import SeasonCheckbox, { toggleSeason } from './SeasonCheckbox';

const REQUEST_ICON = { unreleased: EventIcon, searching: SearchIcon, notFound: SearchOff } as const;

const HINT_KEYS: Partial<Record<RequestInfo['state'], string>> = {
    notFound: 'JellyboostRqNotFoundHint',
    unreleased: 'JellyboostRqUnreleasedHint'
};

/** "requested by X on 3 October", or without X when Radarr/Sonarr did not record who asked. */
function requestedBy(request: RequestInfo): string | null {
    if (!request.requestedAt) return null;

    const when = new Date(request.requestedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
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
        <Stack spacing={0.5} sx={{ my: 1.5 }}>
            <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
                <Icon fontSize='small' color='primary' />
                <Typography variant='body2'>{requestLabel(request)}</Typography>
            </Stack>
            {who && <Typography variant='caption' sx={{ opacity: 0.7 }}>{who}</Typography>}
            {hintKey && <Typography variant='caption' sx={{ opacity: 0.7 }}>{globalize.translate(hintKey)}</Typography>}
            {canRetry && manySeasons && (
                <Stack>
                    {request.seasons.map(n => (
                        <SeasonCheckbox
                            key={n}
                            season={n}
                            label={globalize.translate('JellyboostSeason', n)}
                            checked={picked.includes(n)}
                            onToggle={onToggle}
                        />
                    ))}
                </Stack>
            )}
            {canRetry && (
                <Box>
                    <Button
                        variant='outlined'
                        size='small'
                        startIcon={<Refresh />}
                        disabled={search.isPending || (manySeasons && !picked.length)}
                        onClick={onSearch}
                    >
                        {globalize.translate('JellyboostSearchAgain')}
                    </Button>
                </Box>
            )}
            {search.isSuccess && <Alert severity='success'>{globalize.translate('JellyboostRqSearching')}</Alert>}
            {search.isError && <Alert severity='error'>{search.error.message}</Alert>}
        </Stack>
    );
};

export default RequestPanel;
