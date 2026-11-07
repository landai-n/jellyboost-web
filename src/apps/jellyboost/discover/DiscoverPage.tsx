import React, { type FC, useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import Page from 'components/Page';
import { appRouter } from 'components/router/appRouter';
import globalize from 'lib/globalize';

import { parseViewState, toSearchParams, type ViewState } from 'jellyboost/discover/catalogState';

import DiscoverView from './DiscoverView';
import { lastMediaType } from './typePreference';

/**
 * `#/discover`: the Discover destination. The view (Movies or Series, service, sort, genre, See-all row)
 * lives in the URL, so it can be linked to and the back button works.
 */
const DiscoverPage: FC = () => {
    const [ searchParams, setSearchParams ] = useSearchParams();
    const state = useMemo(() => parseViewState(searchParams, lastMediaType()), [ searchParams ]);

    // Discover had a search of its own: such links go to the Search destination, which searches Discover too
    useEffect(() => {
        if (state.query) void appRouter.show(`/search?query=${encodeURIComponent(state.query)}`);
    }, [ state.query ]);

    const onChange = useCallback((next: ViewState, mode: 'push' | 'replace') => {
        setSearchParams(toSearchParams(next), { replace: mode === 'replace' });
    }, [ setSearchParams ]);

    return (
        <Page
            id='jellyboostDiscoverPage'
            title={globalize.translate('JellyboostDiscover')}
            className='mainAnimatedPage libraryPage allLibraryPage noSecondaryNavPage jbd-routepage'
        >
            <DiscoverView state={state} onChange={onChange} />
        </Page>
    );
};

export default DiscoverPage;
