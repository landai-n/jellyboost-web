import React, { type FC, useCallback, useMemo, useState } from 'react';

import globalize from 'lib/globalize';

import { useDiscoverRows, useSearch } from 'jellyboost/discover/hooks';
import type { DiscoverItem } from 'jellyboost/discover/types';

import { TitleRow } from './DiscoverRows';
import TitleDialog from './TitleDialog';

import './page.scss';
import './search.scss';

/** The row shows the most popular matches, movies and series together. */
const ROW_LENGTH = 20;

/** The matches to show: by popularity, movies and series together, at most a row's worth. */
const byPopularity = (items: DiscoverItem[]) =>
    [ ...items ].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0)).slice(0, ROW_LENGTH);

/**
 * Under the library results of the Search destination: "Not in your library", the Discover titles that
 * match (Jellyboost Design System, DiscoverNavigation: Search searches the library and Discover together),
 * then the matching series the library has, whose other seasons can be requested from their dialog (a series
 * nobody follows any more shows nowhere else, and the library only knows the seasons it has).
 * Draws nothing while Discover is not set up, or when nothing matches.
 */
const SearchDiscoverRow: FC<{ query: string }> = ({ query }) => {
    const { data: meta } = useDiscoverRows();
    const movies = useSearch(meta ? query : '', 'movie');
    const series = useSearch(meta ? query : '', 'tv');
    const [ opened, setOpened ] = useState<DiscoverItem | null>(null);
    const close = useCallback(() => setOpened(null), []);

    const [ missing, seasons ] = useMemo(() => {
        const shows = series.data?.items ?? [];
        return [
            byPopularity([ ...movies.data?.items ?? [], ...shows ].filter(item => item.status !== 'available')),
            byPopularity(shows.filter(item => item.status === 'available'))
        ];
    }, [ movies.data, series.data ]);

    if (!meta || !query || !(missing.length || seasons.length)) return null;

    return (
        <div className='jbd jbd-search'>
            {missing.length > 0 && <TitleRow title={globalize.translate('JellyboostNotInLibrary')} items={missing} onOpen={setOpened} />}
            {seasons.length > 0 && <TitleRow title={globalize.translate('JellyboostOtherSeasons')} items={seasons} hideAvailable onOpen={setOpened} />}
            {opened && <TitleDialog item={opened} canRequest={meta.canRequest} onClose={close} />}
        </div>
    );
};

export default SearchDiscoverRow;
