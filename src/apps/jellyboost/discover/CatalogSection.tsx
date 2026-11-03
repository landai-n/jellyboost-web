import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import { CATALOG_SORTS, isSort, validGenre } from 'jellyboost/discover/catalogState';
import { useCatalog, useGenres } from 'jellyboost/discover/hooks';
import type { CatalogSort, DiscoverItem, MediaType } from 'jellyboost/discover/types';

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

    const onSort = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        if (isSort(e.target.value)) onSortChange(e.target.value);
    }, [ onSortChange ]);
    const onGenre = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        onGenreChange(e.target.value ? Number(e.target.value) : null);
    }, [ onGenreChange ]);
    const loadMore = useCallback(() => {
        void fetchNextPage();
    }, [ fetchNextPage ]);

    return (
        <Box className='verticalSection'>
            <Stack
                direction='row'
                useFlexGap
                spacing={2}
                sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', px: 3, mb: 1 }}
            >
                <Typography className='sectionTitle sectionTitle-cards' variant='h2'>
                    {`${globalize.translate('JellyboostCatalog')} · ${globalize.translate(type === 'tv' ? 'JellyboostSeries' : 'JellyboostMovies')}`}
                </Typography>
                <Stack direction='row' spacing={1}>
                    <TextField
                        select
                        size='small'
                        label={globalize.translate('JellyboostSortLabel')}
                        value={sort}
                        onChange={onSort}
                        sx={{ minWidth: '10em' }}
                    >
                        {CATALOG_SORTS.map(value => (
                            <MenuItem key={value} value={value}>{globalize.translate(SORT_KEYS[value])}</MenuItem>
                        ))}
                    </TextField>
                    <TextField
                        select
                        size='small'
                        label={globalize.translate('JellyboostGenreLabel')}
                        value={activeGenre === null ? '' : String(activeGenre)}
                        onChange={onGenre}
                        sx={{ minWidth: '10em' }}
                        slotProps={{ select: { displayEmpty: true } }}
                    >
                        <MenuItem value=''>{globalize.translate('JellyboostAllGenres')}</MenuItem>
                        {genres?.map(g => (
                            <MenuItem key={g.id} value={String(g.id)}>{g.name}</MenuItem>
                        ))}
                    </TextField>
                </Stack>
            </Stack>
            <TitleGrid
                items={catalog.data?.items ?? []}
                hasNextPage={catalog.hasNextPage}
                isFetching={catalog.isFetching}
                isError={catalog.isError}
                error={catalog.error}
                fetchNextPage={loadMore}
                onOpen={onOpen}
            />
        </Box>
    );
};

export default CatalogSection;
