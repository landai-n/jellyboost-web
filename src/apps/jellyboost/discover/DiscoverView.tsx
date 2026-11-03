import ArrowBack from '@mui/icons-material/ArrowBack';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import React, { type FC, Fragment, useCallback, useState } from 'react';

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

import CatalogSection from './CatalogSection';
import { FeedRow, LiveRow, RecommendationsRow, TitleGrid } from './DiscoverRows';
import LazyMount from './LazyMount';
import TitleDialog from './TitleDialog';
import { rememberMediaType } from './typePreference';

/** The route of the Discover page for a view (used by "see all" links and the home tiles). */
export const discoverHref = (state: ViewState) => `#/discover?${toSearchParams(state).toString()}`;

interface ServiceTabLabelProps {
    service: ServiceInfo
}

const ServiceTabLabel: FC<ServiceTabLabelProps> = ({ service }) => {
    const logo = tmdbImage(service.logoPath, 'w342');
    return (
        <Box component='span' sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
            {logo && <Box component='img' src={logo} alt='' loading='lazy' sx={{ height: '1.6em', borderRadius: 0.5 }} />}
            {service.name}
        </Box>
    );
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

    return (
        <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 3, mb: 1 }}>
                <Button startIcon={<ArrowBack />} onClick={onBack}>{globalize.translate('JellyboostBack')}</Button>
                <Typography className='sectionTitle sectionTitle-cards' variant='h2'>{rowTitle(row, type)}</Typography>
            </Box>
            <TitleGrid
                items={unique}
                hasNextPage={pages.hasNextPage}
                isFetching={pages.isFetching}
                isError={pages.isError}
                error={pages.error}
                fetchNextPage={loadMore}
                onOpen={onOpen}
            />
        </Box>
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
            {!rows.length && <Box className='padded-left padded-right'>{globalize.translate('JellyboostEmpty')}</Box>}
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
    const closeDialog = useCallback(() => setOpened(null), []);

    const onTypeChange = useCallback((_e: unknown, value: MediaType | null) => {
        if (!value) return;
        rememberMediaType(value);
        onChange(changeType(state, value), 'replace');
    }, [ state, onChange ]);
    const onTabChange = useCallback((_e: unknown, value: string) => {
        onChange(changeTab(state, value), 'replace');
    }, [ state, onChange ]);
    const onBack = useCallback(() => onChange({ ...state, rowId: undefined }, 'replace'), [ state, onChange ]);

    if (isPending) return <Loading />;
    if (isError || !meta) {
        return (
            <Alert severity='error' sx={{ m: 3 }}>
                {globalize.translate('JellyboostError', error instanceof Error ? error.message : String(error ?? ''))}
            </Alert>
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

    return (
        <Box className='jellyboost-discover' sx={{ pb: 4 }}>
            {!state.rowId && (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, px: 3, pt: 2, pb: 1 }}>
                    <ToggleButtonGroup exclusive size='small' value={type} onChange={onTypeChange}>
                        <ToggleButton value='movie'>{globalize.translate('JellyboostMovies')}</ToggleButton>
                        <ToggleButton value='tv'>{globalize.translate('JellyboostSeries')}</ToggleButton>
                    </ToggleButtonGroup>
                    <Tabs
                        value={service ? state.tab : FEATURED}
                        onChange={onTabChange}
                        variant='scrollable'
                        scrollButtons='auto'
                        sx={{ flex: 1, minWidth: 0 }}
                    >
                        <Tab value={FEATURED} label={globalize.translate('JellyboostFeatured')} />
                        {meta.services.map(s => (
                            <Tab key={s.providerId} value={String(s.providerId)} label={<ServiceTabLabel service={s} />} />
                        ))}
                    </Tabs>
                </Box>
            )}

            {body}

            {opened && <TitleDialog item={opened} canRequest={meta.canRequest} onClose={closeDialog} />}
        </Box>
    );
};

export default DiscoverView;
