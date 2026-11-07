import React, { type FC, useCallback, useMemo, useState } from 'react';

import globalize from 'lib/globalize';

import { useDiscoverRows, useSearch } from 'jellyboost/discover/hooks';
import type { DiscoverItem } from 'jellyboost/discover/types';

import { TitleRow } from './DiscoverRows';
import TitleDialog from './TitleDialog';

import './page.scss';

/** The row shows the most popular matches, movies and series together. */
const ROW_LENGTH = 20;

/**
 * Under the library results of the Search destination: "Not in your library", the Discover titles that
 * match (Jellyboost Design System, DiscoverNavigation: Search searches the library and Discover together).
 * Draws nothing while Discover is not set up, or when every match is already in the library.
 */
const SearchDiscoverRow: FC<{ query: string }> = ({ query }) => {
    const { data: meta } = useDiscoverRows();
    const movies = useSearch(meta ? query : '', 'movie');
    const series = useSearch(meta ? query : '', 'tv');
    const [ opened, setOpened ] = useState<DiscoverItem | null>(null);
    const close = useCallback(() => setOpened(null), []);

    const items = useMemo(() => {
        const missing = (list: DiscoverItem[] | undefined) => (list ?? []).filter(item => item.status !== 'available');
        const both = [ ...missing(movies.data?.items), ...missing(series.data?.items) ];
        both.sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
        return both.slice(0, ROW_LENGTH);
    }, [ movies.data, series.data ]);

    if (!meta || !query || !items.length) return null;

    return (
        <div className='jbd jbd-search'>
            <TitleRow title={globalize.translate('JellyboostNotInLibrary')} items={items} onOpen={setOpened} />
            {opened && <TitleDialog item={opened} canRequest={meta.canRequest} onClose={close} />}
        </div>
    );
};

export default SearchDiscoverRow;
