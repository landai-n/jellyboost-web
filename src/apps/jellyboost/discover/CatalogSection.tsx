import Check from '@mui/icons-material/Check';
import ExpandMore from '@mui/icons-material/ExpandMore';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import classNames from 'classnames';
import React, { type FC, type MouseEvent, useCallback, useEffect, useRef, useState } from 'react';

import globalize from 'lib/globalize';

import { CATALOG_SORTS, validGenre } from 'jellyboost/discover/catalogState';
import { useCatalog, useGenres } from 'jellyboost/discover/hooks';
import type { CatalogSort, DiscoverItem, MediaType } from 'jellyboost/discover/types';

import { TitleGrid } from './DiscoverRows';
import { keepInView } from './keepInView';

const SORT_KEYS: Record<CatalogSort, string> = {
    popular: 'JellyboostSortPopular',
    recent: 'JellyboostSortRecent',
    rated: 'JellyboostSortRated'
};

const GenreChip: FC<{ id: number | null, name: string, selected: boolean, onSelect: (id: number | null) => void }> = ({ id, name, selected, onSelect }) => {
    const select = useCallback(() => onSelect(id), [ id, onSelect ]);
    return (
        <button type='button' className={classNames('jbd-chip', { selected })} aria-pressed={selected} onClick={select}>
            {name}
        </button>
    );
};

const SortItem: FC<{ value: CatalogSort, selected: boolean, onSelect: (value: CatalogSort) => void }> = ({ value, selected, onSelect }) => {
    const select = useCallback(() => onSelect(value), [ value, onSelect ]);
    return (
        <MenuItem className='jbd-menu-item' selected={selected} onClick={select}>
            {globalize.translate(SORT_KEYS[value])}
            {selected && <Check className='jbd-menu-check' aria-hidden='true' />}
        </MenuItem>
    );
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

/**
 * "Full catalogue" (Jellyboost Design System, CatalogSection): a service's whole catalogue for the media
 * type, after its rows. Genre chips, All genres first, with Sort as a worded control at the row's end,
 * over the library grid, loaded page by page.
 */
const CatalogSection: FC<CatalogSectionProps> = ({ providerId, type, sort, genre, onSortChange, onGenreChange, onOpen }) => {
    const { data: genres } = useGenres(type);
    // a genre of the other media type may not exist here
    const activeGenre = genres ? validGenre(genre, genres) : genre;
    const catalog = useCatalog(providerId, { type, sort, genre: activeGenre });
    const { fetchNextPage } = catalog;
    const [ sortAnchor, setSortAnchor ] = useState<HTMLElement | null>(null);
    const chips = useRef<HTMLDivElement>(null);

    const loadMore = useCallback(() => {
        void fetchNextPage();
    }, [ fetchNextPage ]);
    const openSort = useCallback((e: MouseEvent<HTMLElement>) => setSortAnchor(e.currentTarget), []);
    const closeSort = useCallback(() => setSortAnchor(null), []);
    const pickSort = useCallback((value: CatalogSort) => {
        setSortAnchor(null);
        onSortChange(value);
    }, [ onSortChange ]);

    useEffect(() => keepInView(chips.current), [ activeGenre, genres ]);

    return (
        <section className='jbd-section jbd-catalog'>
            <div className='jbd-section-head'>
                <h2 className='jbd-section-title'>{globalize.translate('JellyboostCatalog')}</h2>
            </div>
            <div className='jbd-filters'>
                <div ref={chips} className='jbd-chip-scroll' role='group' aria-label={globalize.translate('JellyboostGenreLabel')}>
                    <GenreChip id={null} name={globalize.translate('JellyboostAllGenres')} selected={activeGenre === null} onSelect={onGenreChange} />
                    {genres?.map(g => (
                        <GenreChip key={g.id} id={g.id} name={g.name} selected={activeGenre === g.id} onSelect={onGenreChange} />
                    ))}
                </div>
                <button
                    type='button'
                    className='jbd-btn jbd-btn-ghost jbd-btn-sm jbd-sort'
                    aria-haspopup='menu'
                    aria-label={`${globalize.translate('JellyboostSortLabel')}: ${globalize.translate(SORT_KEYS[sort])}`}
                    onClick={openSort}
                >
                    {globalize.translate(SORT_KEYS[sort])}
                    <ExpandMore aria-hidden='true' />
                </button>
                <Menu
                    open={!!sortAnchor}
                    anchorEl={sortAnchor}
                    onClose={closeSort}
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                    transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                    slotProps={{ paper: { className: 'jbd-menu' } }}
                >
                    {CATALOG_SORTS.map(value => <SortItem key={value} value={value} selected={value === sort} onSelect={pickSort} />)}
                </Menu>
            </div>
            <TitleGrid
                items={catalog.data?.items ?? []}
                hasNextPage={catalog.hasNextPage}
                isFetching={catalog.isFetching}
                isError={catalog.isError}
                fetchNextPage={loadMore}
                onOpen={onOpen}
            />
        </section>
    );
};

export default CatalogSection;
