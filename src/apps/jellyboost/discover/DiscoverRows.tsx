import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import React, { type FC, useEffect, useRef } from 'react';

import globalize from 'lib/globalize';

import { rowTitle } from 'jellyboost/discover/format';
import { useLive, useRecommendations, useRowPage } from 'jellyboost/discover/hooks';
import { itemKey } from 'jellyboost/discover/status';
import type { DiscoverItem, MediaType, RowInfo } from 'jellyboost/discover/types';

import DiscoverCard from './DiscoverCard';
import DiscoverSection from './DiscoverSection';

type OnOpen = (item: DiscoverItem) => void;

/** "week of October 18" for the Top 10. */
export function formatWeek(iso: string): string {
    const date = new Date(`${iso}T00:00:00`);
    return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
}

interface TitleRowProps {
    title: string
    items: DiscoverItem[]
    url?: string
    subtitle?: string
    hideAvailable?: boolean
    onOpen: OnOpen
}

/** A scrolling row of posters with the live status laid over each. */
export const TitleRow: FC<TitleRowProps> = ({ title, items, url, subtitle, hideAvailable, onOpen }) => {
    const { apply } = useLive();

    return (
        <DiscoverSection title={title} url={url} subtitle={subtitle}>
            {items.map(item => (
                <DiscoverCard
                    key={itemKey(item)}
                    item={apply(item)}
                    hideAvailable={hideAvailable}
                    onOpen={onOpen}
                />
            ))}
        </DiscoverSection>
    );
};

interface FeedRowProps {
    row: RowInfo
    type: MediaType
    /** The page showing the whole row. */
    seeAllUrl: string
    onOpen: OnOpen
}

/** A configured row (Top 10, new releases...). Empty or failing rows leave no blank section. */
export const FeedRow: FC<FeedRowProps> = ({ row, type, seeAllUrl, onOpen }) => {
    const { data, isError, error } = useRowPage(row.id, type);

    useEffect(() => {
        if (isError) console.warn('[Jellyboost] discover row', row.id, error);
    }, [ isError, error, row.id ]);

    if (!data?.items.length) return null;

    return (
        <TitleRow
            title={rowTitle({ ...row, mediaType: 'all' }, type)}
            subtitle={data.week ? globalize.translate('JellyboostWeekOf', formatWeek(data.week)) : undefined}
            items={data.items}
            url={seeAllUrl}
            onOpen={onOpen}
        />
    );
};

interface RecommendationsRowProps {
    type: MediaType | 'all'
    /** Titles of the library (home page) instead of titles not in it (Discover). */
    owned: boolean
    onOpen: OnOpen
}

/** "Recommended for you", from the watch history of the signed-in user. */
export const RecommendationsRow: FC<RecommendationsRowProps> = ({ type, owned, onOpen }) => {
    const { data } = useRecommendations(type, owned);
    if (!data?.items.length) return null;

    return (
        <TitleRow
            title={globalize.translate('JellyboostForYou')}
            items={data.items}
            hideAvailable={owned}
            onOpen={onOpen}
        />
    );
};

interface LiveRowProps {
    kind: 'downloads' | 'requests'
    type: MediaType
    onOpen: OnOpen
}

/** "Downloading now" and "Requested": followed live, hidden while empty. */
export const LiveRow: FC<LiveRowProps> = ({ kind, type, onOpen }) => {
    const { snapshot } = useLive();
    const source = kind === 'downloads' ? snapshot?.downloadItems : snapshot?.requestItems;
    const items = source?.filter(item => item.mediaType === type) ?? [];
    if (!items.length) return null;

    return (
        <DiscoverSection
            title={globalize.translate(kind === 'downloads' ? 'JellyboostInProgress' : 'JellyboostWaiting')}
        >
            {items.map(item => (
                <DiscoverCard key={itemKey(item)} item={item} onOpen={onOpen} />
            ))}
        </DiscoverSection>
    );
};

interface TitleGridProps {
    items: DiscoverItem[]
    hasNextPage: boolean
    isFetching: boolean
    isError?: boolean
    error?: unknown
    fetchNextPage: () => void
    onOpen: OnOpen
}

/** A wrapping grid that loads the next page while its end is near the viewport. */
export const TitleGrid: FC<TitleGridProps> = ({ items, hasNextPage, isFetching, isError, error, fetchNextPage, onOpen }) => {
    const { apply } = useLive();
    const sentinel = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = sentinel.current;
        if (!el || !hasNextPage || isFetching || isError) return;

        // keep loading while the end is still on screen (tall screens, or a page of duplicates)
        if (el.getBoundingClientRect().top < window.innerHeight + 800) {
            fetchNextPage();
            return;
        }

        if (typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) fetchNextPage();
        }, { rootMargin: '800px 0px' });
        observer.observe(el);
        return () => observer.disconnect();
    }, [ hasNextPage, isFetching, isError, items.length, fetchNextPage ]);

    return (
        <>
            <Box className='itemsContainer vertical-wrap padded-left padded-right'>
                {items.map(item => (
                    <DiscoverCard key={itemKey(item)} item={apply(item)} shape='portrait' onOpen={onOpen} />
                ))}
            </Box>
            <Box ref={sentinel} sx={{ display: 'flex', justifyContent: 'center', minHeight: '3em', py: 2 }}>
                {isFetching && <CircularProgress size={24} />}
            </Box>
            {isError && (
                <Alert severity='error' sx={{ mx: 3 }}>
                    {globalize.translate('JellyboostError', error instanceof Error ? error.message : String(error ?? ''))}
                </Alert>
            )}
            {!isFetching && !isError && !items.length && (
                <Box className='padded-left padded-right'>{globalize.translate('JellyboostEmpty')}</Box>
            )}
        </>
    );
};
