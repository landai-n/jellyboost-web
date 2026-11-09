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
import { tmdbImage } from 'jellyboost/discover/format';
import { useDiscoverRows, useLive, useRecommendations, useRowPages, useRowPagesSettled } from 'jellyboost/discover/hooks';
import type { CatalogSort, DiscoverItem, MediaType, RowInfo, RowsResponse, ServiceInfo } from 'jellyboost/discover/types';

import CatalogSection from './CatalogSection';
import { useCondensedHeader } from './condensedHeader';
import { EmptyState, ErrorBanner, FeedRow, feedTitle, formatWeek, LiveRow, RecommendationsRow, SkeletonRow, TitleGrid } from './DiscoverRows';
import { keepInView } from './keepInView';
import LazyMount from './LazyMount';
import TitleDialog from './TitleDialog';
import { rememberMediaType } from './typePreference';

import './page.scss';

/** The route of the Discover page for a view (used by See-all links and the home tiles). */
export const discoverHref = (state: ViewState) => `#/discover?${toSearchParams(state).toString()}`;

interface ServiceChipProps {
    id: string
    label: string
    service: ServiceInfo | null
    selected: boolean
    onSelect: (id: string) => void
}

/** A chip of the band: "Featured" as text, or a service by its 22px logo and its name (a logo alone is not a label). */
const ServiceChip: FC<ServiceChipProps> = ({ id, label, service, selected, onSelect }) => {
    const logo = service ? tmdbImage(service.logoPath, 'w300') : undefined;
    const select = useCallback(() => onSelect(id), [ id, onSelect ]);

    return (
        <button
            type='button'
            role='tab'
            aria-selected={selected}
            className={classNames('jbd-chip jbd-svc', { selected, text: !service })}
            onClick={select}
        >
            {service && (
                <span className='jbd-svc-logo' aria-hidden='true'>
                    {logo ? <img src={logo} alt='' loading='lazy' /> : label.charAt(0)}
                </span>
            )}
            {label}
        </button>
    );
};

interface TypeTabProps {
    value: MediaType
    selected: boolean
    onSelect: (value: MediaType) => void
    children: string
}

const TypeTab: FC<TypeTabProps> = ({ value, selected, onSelect, children }) => {
    const select = useCallback(() => onSelect(value), [ value, onSelect ]);
    return (
        <button type='button' className={classNames('jbd-tab', { selected })} aria-pressed={selected} onClick={select}>
            {children}
        </button>
    );
};

interface RowGridProps {
    row: RowInfo
    type: ViewState['type']
    onOpen: (item: DiscoverItem) => void
    onBack: () => void
}

/** A row's See-all page: Back, the row title with its note under it, then the grid. */
const RowGrid: FC<RowGridProps> = ({ row, type, onOpen, onBack }) => {
    const pages = useRowPages(row.id, type);
    const { fetchNextPage } = pages;
    const unique = flattenPages(pages.data?.pages ?? []);
    const loadMore = useCallback(() => {
        void fetchNextPage();
    }, [ fetchNextPage ]);

    // Escape steps back, unless a dialog is open on top
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !document.querySelector('.jbd-dialog')) onBack();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [ onBack ]);

    const week = pages.data?.pages[0]?.week;

    return (
        <div className='jbd-seeall'>
            <div className='jbd-seeall-head'>
                <button type='button' className='jbd-icon-btn' aria-label={globalize.translate('JellyboostBack')} onClick={onBack}>
                    <ArrowBack aria-hidden='true' />
                </button>
                <div>
                    <h1 className='jbd-seeall-title'>{feedTitle(row)}</h1>
                    {week && <div className='jbd-seeall-note'>{globalize.translate('JellyboostWeekOf', formatWeek(week))}</div>}
                </div>
            </div>
            <TitleGrid
                items={unique}
                hasNextPage={pages.hasNextPage}
                isFetching={pages.isFetching}
                isError={pages.isError}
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

/** Rows load as they come within 600px of the viewport (LazyMount), except the first few. */
const RowList: FC<{ rows: RowInfo[], eager: number, state: ViewState, onOpen: BodyProps['onOpen'] }> = ({ rows, eager, state, onOpen }) => (
    <>
        {rows.map((row, i) => {
            const feed = <FeedRow row={row} type={state.type} seeAllUrl={discoverHref(openRow(state, row.id))} onOpen={onOpen} />;
            return i < eager ?
                <Fragment key={row.id}>{feed}</Fragment> :
                <LazyMount key={row.id} placeholder={<SkeletonRow title={feedTitle(row)} />}>{feed}</LazyMount>;
        })}
    </>
);

/** How many rows load at once at the top of a page. */
const EAGER_ROWS = 3;
/** Past this, the page is shown even if a top row has not answered (a slow service). */
const SETTLE_TIMEOUT_MS = 4000;

/**
 * Whether the top of the featured page can be drawn: the rows that show only when they have titles (Downloading now,
 * Requested, Recommended for you) and the first configured rows have answered. Until then placeholders stand in, so no row
 * appears above the others afterwards and pushes the page under the pointer.
 */
function useTopSettled(rows: RowInfo[], type: MediaType, recommendations: boolean): boolean {
    const { snapshot } = useLive();
    const recs = useRecommendations(type, false, recommendations);
    const rowsSettled = useRowPagesSettled(rows.slice(0, EAGER_ROWS).map(r => r.id), type);
    const [ timedOut, setTimedOut ] = useState(false);

    useEffect(() => {
        setTimedOut(false);
        const timer = window.setTimeout(() => setTimedOut(true), SETTLE_TIMEOUT_MS);
        return () => window.clearTimeout(timer);
    }, [ type ]);

    return timedOut || (!!snapshot && (!recommendations || !recs.isPending) && rowsSettled);
}

/** Featured: Downloading now, Requested, Recommended for you, then the configured rows. */
const FeaturedBody: FC<BodyProps> = ({ state, meta, onOpen }) => {
    const rows = featuredRows(meta.rows, state.type);
    const settled = useTopSettled(rows, state.type, meta.recommendations);

    // untitled: which rows come first is not known yet
    if (!settled) {
        return (
            <>
                {Array.from({ length: EAGER_ROWS }, (_, i) => <SkeletonRow key={i} />)}
            </>
        );
    }

    return (
        <>
            <LiveRow kind='downloads' type={state.type} onOpen={onOpen} />
            <LiveRow kind='requests' type={state.type} onOpen={onOpen} />
            {meta.recommendations && <RecommendationsRow type={state.type} onOpen={onOpen} />}
            <RowList rows={rows} eager={EAGER_ROWS} state={state} onOpen={onOpen} />
            {!rows.length && <EmptyState />}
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

/** The top the chip band sticks to: right under the app's header, wherever that ends. */
function useStickyTop(root: React.RefObject<HTMLElement | null>) {
    useLayoutEffect(() => {
        const sync = () => {
            const header = document.querySelector('.skinHeader');
            const bottom = header && !document.body.classList.contains('dscv-condensed') ? header.getBoundingClientRect().bottom : 0;
            root.current?.style.setProperty('--jbd-top', `${Math.max(0, Math.round(bottom))}px`);
        };
        sync();
        window.addEventListener('resize', sync, { passive: true });
        return () => window.removeEventListener('resize', sync);
    });
}

/** Once the band has reached its sticky top it gets a hairline under it. */
function useStuck(band: React.RefObject<HTMLElement | null>) {
    const [ stuck, setStuck ] = useState(false);

    useEffect(() => {
        const check = () => {
            const el = band.current;
            if (!el) return;
            const top = Number.parseFloat(getComputedStyle(el).top) || 0;
            const prev = el.previousElementSibling?.getBoundingClientRect().bottom ?? 0;
            // stuck: the band sits at its sticky top, above where the title row would leave it
            setStuck(el.getBoundingClientRect().top <= top + 1 && prev < top);
        };
        check();
        document.addEventListener('scroll', check, { passive: true, capture: true });
        return () => document.removeEventListener('scroll', check, { capture: true });
    }, [ band ]);

    return stuck;
}

interface DiscoverViewProps {
    state: ViewState
    /** `replace`: switching tab or media type should not pile up history entries. */
    onChange: (state: ViewState, mode: 'push' | 'replace') => void
}

/**
 * The Discover screen (Jellyboost Design System, DiscoverBar / DiscoverNavigation): the title row with
 * Movies | Series at its end, the service chips (the screen's one navigation row, the only one that
 * sticks), then the rows. Discover is an app destination: no Back, and no search of its own, since
 * the Search destination searches the library and Discover together.
 */
const DiscoverView: FC<DiscoverViewProps> = ({ state, onChange }) => {
    const { data: meta, isPending, isError } = useDiscoverRows();
    const [ opened, setOpened ] = useState<DiscoverItem | null>(null);
    const root = useRef<HTMLDivElement>(null);
    const band = useRef<HTMLDivElement>(null);
    const closeDialog = useCallback(() => setOpened(null), []);
    useCondensedHeader(root);
    useStickyTop(root);
    const stuck = useStuck(band);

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

    useEffect(() => keepInView(band.current), [ state.tab, meta ]);

    if (isPending) return <Loading />;
    if (isError || !meta) {
        return (
            <div ref={root} className='jbd jbd-page'>
                <ErrorBanner />
            </div>
        );
    }

    const { type } = state;
    const service = meta.services.find(s => String(s.providerId) === state.tab) ?? null;
    const bodyProps = { state, meta, onOpen: setOpened, onChange };

    if (state.rowId) {
        const row = meta.rows.find(r => r.id === state.rowId);
        return (
            <div ref={root} className='jbd jbd-page'>
                {row ? <RowGrid row={row} type={type} onOpen={setOpened} onBack={onBack} /> : <EmptyState />}
                {opened && <TitleDialog item={opened} canRequest={meta.canRequest} onClose={closeDialog} />}
            </div>
        );
    }

    const tab = service ? state.tab : FEATURED;

    return (
        <div ref={root} className='jbd jbd-page'>
            <div className='jbd-screen-head'>
                <h1 className='jbd-screen-title'>{globalize.translate('JellyboostDiscover')}</h1>
                <div className='jbd-tabs' role='group'>
                    <TypeTab value='movie' selected={type === 'movie'} onSelect={onTypeChange}>
                        {globalize.translate('JellyboostMovies')}
                    </TypeTab>
                    <TypeTab value='tv' selected={type === 'tv'} onSelect={onTypeChange}>
                        {globalize.translate('JellyboostSeries')}
                    </TypeTab>
                </div>
            </div>

            <div ref={band} className={classNames('jbd-chip-band', { stuck })} role='tablist'>
                <ServiceChip
                    id={FEATURED}
                    label={globalize.translate('JellyboostFeatured')}
                    service={null}
                    selected={tab === FEATURED}
                    onSelect={onTabChange}
                />
                {meta.services.map(s => (
                    <ServiceChip
                        key={s.providerId}
                        id={String(s.providerId)}
                        label={s.name}
                        service={s}
                        selected={tab === String(s.providerId)}
                        onSelect={onTabChange}
                    />
                ))}
            </div>

            <div className='jbd-content'>
                {service ? <ServiceBody {...bodyProps} service={service} /> : <FeaturedBody {...bodyProps} />}
            </div>

            {opened && <TitleDialog item={opened} canRequest={meta.canRequest} onClose={closeDialog} />}
        </div>
    );
};

export default DiscoverView;
