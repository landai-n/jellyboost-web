import ErrorOutline from '@mui/icons-material/ErrorOutline';
import React, { type FC, useEffect, useRef } from 'react';

import globalize from 'lib/globalize';

import { rowTitle } from 'jellyboost/discover/format';
import { useLive, useRecommendations, useRowPage } from 'jellyboost/discover/hooks';
import { itemKey } from 'jellyboost/discover/status';
import type { DiscoverItem, MediaType, RowInfo } from 'jellyboost/discover/types';
import { formatDateTime } from 'jellyboost/locale';

import PosterCard from './PosterCard';
import Row from './Row';

type OnOpen = (item: DiscoverItem) => void;

/** "November 1", for "Week of November 1" under the Top 10. */
export function formatWeek(iso: string): string {
    const date = new Date(`${iso}T00:00:00`);
    return Number.isNaN(date.getTime()) ? iso : formatDateTime(date, { day: 'numeric', month: 'long' });
}

/** A row's title: Movies | Series already says the type, so it is not repeated. */
export const feedTitle = (row: RowInfo) => rowTitle({ ...row, mediaType: 'all' });

/** The loading state of the design system: a 24px spinner. */
export const Spinner: FC = () => <div className='jbd-spinner' role='progressbar' aria-label={globalize.translate('JellyboostLoadMore')} />;

/** A failed load, in the error banner. */
export const ErrorBanner: FC<{ message?: string }> = ({ message }) => (
    <div className='jbd-banner' role='alert'>
        <ErrorOutline aria-hidden='true' />
        <span>{message ?? globalize.translate('JellyboostRowError')}</span>
    </div>
);

/** Nothing to show, in a dashed panel. */
export const EmptyState: FC<{ message?: string }> = ({ message }) => (
    <div className='jbd-empty'>{message ?? globalize.translate('JellyboostEmpty')}</div>
);

/** Posters still loading: the size of real ones, so nothing moves when they come. */
export const SkeletonCards: FC<{ count?: number }> = ({ count = 10 }) => (
    <>
        {Array.from({ length: count }, (_, i) => (
            <div key={i} className='jbd-card jbd-card-skeleton' aria-hidden='true'>
                <div className='jbd-art' />
                <div className='jbd-card-meta'>
                    <div>
                        <div className='jbd-ttl'><span /></div>
                        <div className='jbd-sub'><span /></div>
                    </div>
                </div>
            </div>
        ))}
    </>
);

/** A row still loading, as tall as a loaded one: its title when known, then placeholder posters. */
export const SkeletonRow: FC<{ title?: string }> = ({ title }) => (
    <Row title={title ?? '\u00a0'}>
        <SkeletonCards />
    </Row>
);

interface TitleRowProps {
    title: string
    items: DiscoverItem[]
    url?: string
    note?: string
    hideAvailable?: boolean
    onOpen: OnOpen
}

/** A row of posters with the live status laid over each. */
export const TitleRow: FC<TitleRowProps> = ({ title, items, url, note, hideAvailable, onOpen }) => {
    const { apply } = useLive();

    return (
        <Row title={title} note={note} url={url}>
            {items.map(item => (
                <PosterCard key={itemKey(item)} item={apply(item)} hideAvailable={hideAvailable} onOpen={onOpen} />
            ))}
        </Row>
    );
};

interface FeedRowProps {
    row: RowInfo
    type: MediaType
    /** The page showing the whole row. */
    seeAllUrl: string
    onOpen: OnOpen
}

/** A configured row (Top 10, new releases...): placeholders while it loads; a row that is empty or fails draws nothing. */
export const FeedRow: FC<FeedRowProps> = ({ row, type, seeAllUrl, onOpen }) => {
    const { data, isPending, isError, error } = useRowPage(row.id, type);

    useEffect(() => {
        if (isError) console.warn('[Jellyboost] discover row', row.id, error);
    }, [ isError, error, row.id ]);

    // loading: the row's room is kept, so the rows under it do not move twice
    if (isPending) return <SkeletonRow title={feedTitle(row)} />;
    if (!data?.items.length) return null;

    return (
        <TitleRow
            title={feedTitle(row)}
            note={data.week ? globalize.translate('JellyboostWeekOf', formatWeek(data.week)) : undefined}
            items={data.items}
            url={seeAllUrl}
            onOpen={onOpen}
        />
    );
};

/** "Recommended for you", from the watch history of the signed-in user: titles not in the library. */
export const RecommendationsRow: FC<{ type: MediaType, onOpen: OnOpen }> = ({ type, onOpen }) => {
    const { data } = useRecommendations(type, false);
    if (!data?.items.length) return null;

    return <TitleRow title={globalize.translate('JellyboostForYou')} items={data.items} onOpen={onOpen} />;
};

interface LiveRowProps {
    kind: 'downloads' | 'requests'
    type: MediaType
    onOpen: OnOpen
}

/** "Downloading now" and "Requested": followed live, filtered to Movies | Series, hidden while empty. */
export const LiveRow: FC<LiveRowProps> = ({ kind, type, onOpen }) => {
    const { snapshot } = useLive();
    const source = kind === 'downloads' ? snapshot?.downloadItems : snapshot?.requestItems;
    const items = source?.filter(item => item.mediaType === type) ?? [];
    if (!items.length) return null;

    return (
        <Row title={globalize.translate(kind === 'downloads' ? 'JellyboostInProgress' : 'JellyboostWaiting')}>
            {items.map(item => <PosterCard key={itemKey(item)} item={item} onOpen={onOpen} />)}
        </Row>
    );
};

interface TitleGridProps {
    items: DiscoverItem[]
    hasNextPage: boolean
    isFetching: boolean
    isError?: boolean
    /** Shown when there is nothing; "Nothing here yet." by default. */
    emptyMessage?: string
    fetchNextPage: () => void
    onOpen: OnOpen
}

/** The library grid (`.m-grid`): loads the next page while its end is within 800px of the viewport. */
export const TitleGrid: FC<TitleGridProps> = ({ items, hasNextPage, isFetching, isError, emptyMessage, fetchNextPage, onOpen }) => {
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
            {isError && <ErrorBanner />}
            {!isError && !isFetching && !items.length && <EmptyState message={emptyMessage} />}
            {items.length > 0 && (
                <div className='jbd-grid'>
                    {items.map(item => <PosterCard key={itemKey(item)} item={apply(item)} onOpen={onOpen} />)}
                </div>
            )}
            <div ref={sentinel} className='jbd-sentinel'>
                {isFetching && <Spinner />}
            </div>
        </>
    );
};
