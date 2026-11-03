import React, { type FC, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import Page from 'components/Page';
import globalize from 'lib/globalize';

import { parseViewState, toSearchParams, type ViewState } from 'jellyboost/discover/catalogState';

import './discover.scss';
import DiscoverView from './DiscoverView';
import { lastMediaType } from './typePreference';

/**
 * `#/discover`: the whole Discover screen as a page. The view (Movies or Series, service tab, sort,
 * genre, "see all" row) lives in the URL, so it can be linked to and the back button works.
 */
const DiscoverPage: FC = () => {
    const [ searchParams, setSearchParams ] = useSearchParams();
    const state = useMemo(() => parseViewState(searchParams, lastMediaType()), [ searchParams ]);

    const onChange = useCallback((next: ViewState, mode: 'push' | 'replace') => {
        setSearchParams(toSearchParams(next), { replace: mode === 'replace' });
    }, [ setSearchParams ]);

    return (
        <Page
            id='jellyboostDiscoverPage'
            title={globalize.translate('JellyboostDiscover')}
            className='mainAnimatedPage libraryPage allLibraryPage noSecondaryNavPage dscv-root dscv-routepage'
        >
            <DiscoverView state={state} onChange={onChange} />
        </Page>
    );
};

export default DiscoverPage;
