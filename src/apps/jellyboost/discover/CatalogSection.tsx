import React, { type ChangeEvent, type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import { CATALOG_SORTS, isSort, validGenre } from 'jellyboost/discover/catalogState';
import { useCatalog, useGenres } from 'jellyboost/discover/hooks';
import type { CatalogSort, DiscoverItem, MediaType } from 'jellyboost/discover/types';

import './discover.scss';
import { TitleGrid } from './DiscoverRows';

const SORT_KEYS: Record<CatalogSort, string> = {
    popular: 'JellyboostSortPopular',
    recent: 'JellyboostSortRecent',
    rated: 'JellyboostSortRated'
};

interface CatalogSectionProps {
    providerId: number
    type: MediaType
    sort: CatalogSort
    genre: number | null
    onSortChange: (sort: CatalogSort) => void
    onGenreChange: (genre: number | null) => void
    onOpen: (item: DiscoverItem) => void
}

/** "Full catalogue": a whole streaming service, sorted, filtered by genre, loaded as you scroll. */
const CatalogSection: FC<CatalogSectionProps> = ({ providerId, type, sort, genre, onSortChange, onGenreChange, onOpen }) => {
    const { data: genres } = useGenres(type);
    // a genre of the other media type may not exist here
    const activeGenre = genres ? validGenre(genre, genres) : genre;
    const catalog = useCatalog(providerId, { type, sort, genre: activeGenre });
    const { fetchNextPage } = catalog;

    const onSort = useCallback((e: ChangeEvent<HTMLSelectElement>) => {
        if (isSort(e.target.value)) onSortChange(e.target.value);
    }, [ onSortChange ]);
    const onGenre = useCallback((e: ChangeEvent<HTMLSelectElement>) => {
        onGenreChange(e.target.value ? Number(e.target.value) : null);
    }, [ onGenreChange ]);
    const loadMore = useCallback(() => {
        void fetchNextPage();
    }, [ fetchNextPage ]);

    return (
        <div className='verticalSection dscv-root dscv-catalog'>
            <div className='sectionTitleContainer sectionTitleContainer-cards padded-left padded-right dscv-cathead'>
                <h2 className='sectionTitle sectionTitle-cards'>
                    {`${globalize.translate('JellyboostCatalog')} · ${globalize.translate(type === 'tv' ? 'JellyboostSeries' : 'JellyboostMovies')}`}
                </h2>
                <div className='dscv-filters'>
                    <select
                        className='dscv-select dscv-sort'
                        aria-label={globalize.translate('JellyboostSortLabel')}
                        value={sort}
                        onChange={onSort}
                    >
                        {CATALOG_SORTS.map(value => (
                            <option key={value} value={value}>{globalize.translate(SORT_KEYS[value])}</option>
                        ))}
                    </select>
                    <select
                        className='dscv-select dscv-genre'
                        aria-label={globalize.translate('JellyboostGenreLabel')}
                        value={activeGenre === null ? '' : String(activeGenre)}
                        onChange={onGenre}
                    >
                        <option value=''>{globalize.translate('JellyboostAllGenres')}</option>
                        {genres?.map(g => (
                            <option key={g.id} value={String(g.id)}>{g.name}</option>
                        ))}
                    </select>
                </div>
            </div>
            <TitleGrid
                items={catalog.data?.items ?? []}
                hasNextPage={catalog.hasNextPage}
                isFetching={catalog.isFetching}
                isError={catalog.isError}
                error={catalog.error}
                fetchNextPage={loadMore}
                onOpen={onOpen}
            />
        </div>
    );
};

export default CatalogSection;
