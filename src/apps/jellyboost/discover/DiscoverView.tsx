import ArrowBack from '@mui/icons-material/ArrowBack';
import classNames from 'classnames';
import React, { type FC, Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import Loading from 'components/loading/LoadingComponent';
import globalize from 'lib/globalize';

import {
    changeGenre,
    changeSort,
    changeTab,
    changeType,
    FEATURED,
    featuredRows,
    flattenPages,
    openRow,
    serviceRows,
    toSearchParams,
    type ViewState
} from 'jellyboost/discover/catalogState';
import { rowTitle, tmdbImage } from 'jellyboost/discover/format';
import { useDiscoverRows, useRowPages } from 'jellyboost/discover/hooks';
import type { CatalogSort, DiscoverItem, MediaType, RowInfo, RowsResponse, ServiceInfo } from 'jellyboost/discover/types';

import './discover.scss';
import CatalogSection from './CatalogSection';
import { FeedRow, formatWeek, LiveRow, RecommendationsRow, TitleGrid } from './DiscoverRows';
import LazyMount from './LazyMount';
import TitleDialog from './TitleDialog';
import { rememberMediaType } from './typePreference';

/** The route of the Discover page for a view (used by "see all" links and the home tiles). */
export const discoverHref = (state: ViewState) => `#/discover?${toSearchParams(state).toString()}`;

interface ServiceTabProps {
    id: string
    label: string
    service: ServiceInfo | null
    active: boolean
    onSelect: (id: string) => void
}

/** A tab of the bar: "Featured" or a streaming service with its logo. */
const ServiceTab: FC<ServiceTabProps> = ({ id, label, service, active, onSelect }) => {
    const logo = service ? tmdbImage(service.logoPath, 'w342') : undefined;
    const select = useCallback(() => onSelect(id), [ id, onSelect ]);

    return (
        <button type='button' role='tab' aria-selected={active} className={classNames('dscv-tab', { active })} onClick={select}>
            {logo && <img src={logo} alt='' loading='lazy' />}
            <span>{label}</span>
        </button>
    );
};

interface TypeButtonProps {
    value: MediaType
    active: boolean
    onSelect: (value: MediaType) => void
    children: string
}

const TypeButton: FC<TypeButtonProps> = ({ value, active, onSelect, children }) => {
    const select = useCallback(() => onSelect(value), [ value, onSelect ]);

    return <button type='button' className={active ? 'active' : undefined} aria-pressed={active} onClick={select}>{children}</button>;
};

interface RowGridProps {
    row: RowInfo
    type: ViewState['type']
    onOpen: (item: DiscoverItem) => void
    onBack: () => void
}

/** The "see all" grid of one row. */
const RowGrid: FC<RowGridProps> = ({ row, type, onOpen, onBack }) => {
    const pages = useRowPages(row.id, type);
    const { fetchNextPage } = pages;
    const unique = flattenPages(pages.data?.pages ?? []);
    const loadMore = useCallback(() => {
        void fetchNextPage();
    }, [ fetchNextPage ]);

    // Escape steps back out of a "see all" grid, unless a title dialog is open on top of it
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !document.querySelector('.dscv-dialog')) onBack();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [ onBack ]);

    const week = pages.data?.pages[0]?.week;

    return (
        <div>
            <div className='dscv-gridhead'>
                <button type='button' className='dscv-iconbtn' aria-label={globalize.translate('JellyboostBack')} onClick={onBack}>
                    <ArrowBack aria-hidden='true' />
                </button>
                <h2 className='sectionTitle sectionTitle-cards'>{rowTitle(row, type)}</h2>
            </div>
            {week && <div className='dscv-message dscv-gridsub'>{globalize.translate('JellyboostWeekOf', formatWeek(week))}</div>}
            <TitleGrid
                items={unique}
                hasNextPage={pages.hasNextPage}
                isFetching={pages.isFetching}
                isError={pages.isError}
                error={pages.error}
                fetchNextPage={loadMore}
                onOpen={onOpen}
            />
        </div>
    );
};

interface BodyProps {
    state: ViewState
    meta: RowsResponse
    onOpen: (item: DiscoverItem) => void
    onChange: (state: ViewState, mode: 'push' | 'replace') => void
}

/** Rows are loaded as they come near the screen, except the first few. */
const RowList: FC<{ rows: RowInfo[], eager: number, state: ViewState, onOpen: BodyProps['onOpen'] }> = ({ rows, eager, state, onOpen }) => (
    <>
        {rows.map((row, i) => {
            const feed = (
                <FeedRow row={row} type={state.type} seeAllUrl={discoverHref(openRow(state, row.id))} onOpen={onOpen} />
            );
            return i < eager ? <Fragment key={row.id}>{feed}</Fragment> : <LazyMount key={row.id}>{feed}</LazyMount>;
        })}
    </>
);

/** "Featured": what is downloading, the recommendations, the Netflix Top 10, then what is new everywhere. */
const FeaturedBody: FC<BodyProps> = ({ state, meta, onOpen }) => {
    const rows = featuredRows(meta.rows, state.type);

    return (
        <>
            <LiveRow kind='downloads' type={state.type} onOpen={onOpen} />
            <LiveRow kind='requests' type={state.type} onOpen={onOpen} />
            {meta.recommendations && <RecommendationsRow type={state.type} owned={false} onOpen={onOpen} />}
            <RowList rows={rows} eager={3} state={state} onOpen={onOpen} />
            {!rows.length && <div className='dscv-message'>{globalize.translate('JellyboostEmpty')}</div>}
        </>
    );
};

/** One service: its rows, then its whole catalogue. */
const ServiceBody: FC<BodyProps & { service: ServiceInfo }> = ({ state, meta, service, onOpen, onChange }) => {
    const onSortChange = useCallback((sort: CatalogSort) => onChange(changeSort(state, sort), 'replace'), [ state, onChange ]);
    const onGenreChange = useCallback((genre: number | null) => onChange(changeGenre(state, genre), 'replace'), [ state, onChange ]);

    return (
        <>
            <RowList rows={serviceRows(meta.rows, state.type, service.providerId)} eager={2} state={state} onOpen={onOpen} />
            <CatalogSection
                providerId={service.providerId}
                type={state.type}
                sort={state.sort}
                genre={state.genre}
                onSortChange={onSortChange}
                onGenreChange={onGenreChange}
                onOpen={onOpen}
            />
        </>
    );
};

interface DiscoverViewProps {
    state: ViewState
    /** `replace`: switching tab or media type should not pile up history entries. */
    onChange: (state: ViewState, mode: 'push' | 'replace') => void
}

/**
 * The Discover screen: a Movies | Series switch, "Featured" and one tab per streaming service, each
 * with its rows (and, for a service, its whole catalogue). Used by the `#/discover` route and by the
 * home page's Discover tab; the state comes from the URL in the first and from the tab in the second.
 */
const DiscoverView: FC<DiscoverViewProps> = ({ state, onChange }) => {
    const { data: meta, isPending, isError, error } = useDiscoverRows();
    const [ opened, setOpened ] = useState<DiscoverItem | null>(null);
    const root = useRef<HTMLDivElement>(null);
    const tabs = useRef<HTMLDivElement>(null);
    const closeDialog = useCallback(() => setOpened(null), []);

    const onTypeChange = useCallback((value: MediaType) => {
        if (value === state.type) return;
        rememberMediaType(value);
        onChange(changeType(state, value), 'replace');
    }, [ state, onChange ]);
    const onTabChange = useCallback((value: string) => {
        if (value === state.tab) return;
        onChange(changeTab(state, value), 'replace');
    }, [ state, onChange ]);
    const onBack = useCallback(() => onChange({ ...state, rowId: undefined }, 'replace'), [ state, onChange ]);

    // the service bar sticks right under the header, whose height depends on the tabs it holds
    useLayoutEffect(() => {
        const sync = () => {
            const header = document.querySelector('.skinHeader');
            if (header) root.current?.style.setProperty('--dscv-top', `${Math.round(header.getBoundingClientRect().bottom)}px`);
        };
        sync();
        window.addEventListener('resize', sync, { passive: true });
        return () => window.removeEventListener('resize', sync);
    });

    // keep the selected tab in view
    useEffect(() => {
        const bar = tabs.current;
        const active = bar?.querySelector<HTMLElement>('.dscv-tab.active');
        if (bar && active) bar.scrollLeft = active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2;
    }, [ state.tab, meta ]);

    if (isPending) return <Loading />;
    if (isError || !meta) {
        return (
            <div className='dscv-root dscv-message dscv-error'>
                {globalize.translate('JellyboostError', error instanceof Error ? error.message : String(error ?? ''))}
            </div>
        );
    }

    const { type } = state;
    const service = meta.services.find(s => String(s.providerId) === state.tab) ?? null;
    const row = state.rowId ? meta.rows.find(r => r.id === state.rowId) : undefined;
    const bodyProps = { state, meta, onOpen: setOpened, onChange };

    let body = null;
    if (state.rowId) {
        body = row ? <RowGrid row={row} type={type} onOpen={setOpened} onBack={onBack} /> : null;
    } else if (service) {
        body = <ServiceBody {...bodyProps} service={service} />;
    } else {
        body = <FeaturedBody {...bodyProps} />;
    }

    const activeTab = service ? state.tab : FEATURED;

    return (
        <div ref={root} className='jellyboost-discover dscv-root dscv-page'>
            {!state.rowId && (
                <div className='dscv-bar'>
                    <div className='dscv-seg dscv-typeswitch' role='group'>
                        <TypeButton value='movie' active={type === 'movie'} onSelect={onTypeChange}>
                            {globalize.translate('JellyboostMovies')}
                        </TypeButton>
                        <TypeButton value='tv' active={type === 'tv'} onSelect={onTypeChange}>
                            {globalize.translate('JellyboostSeries')}
                        </TypeButton>
                    </div>
                    <div ref={tabs} className='dscv-tabs' role='tablist'>
                        <ServiceTab
                            id={FEATURED}
                            label={globalize.translate('JellyboostFeatured')}
                            service={null}
                            active={activeTab === FEATURED}
                            onSelect={onTabChange}
                        />
                        {meta.services.map(s => (
                            <ServiceTab
                                key={s.providerId}
                                id={String(s.providerId)}
                                label={s.name}
                                service={s}
                                active={activeTab === String(s.providerId)}
                                onSelect={onTabChange}
                            />
                        ))}
                    </div>
                </div>
            )}

            {body}

            {opened && <TitleDialog item={opened} canRequest={meta.canRequest} onClose={closeDialog} />}
        </div>
    );
};

export default DiscoverView;
