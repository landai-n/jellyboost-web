import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

import { LibraryRoutes } from 'apps/modern/features/libraries/constants/libraryRoutes';
import useCurrentTab from 'hooks/useCurrentTab';
import globalize from 'lib/globalize';

import { useJellyboostChrome } from './useJellyboostChrome';

import './libraryBar.scss';

interface TabChangeEvent extends Event {
    detail: { selectedTabIndex: number }
}

/**
 * A library's views (Movies | Suggestions | Favourites…) as the screen's chip row under the top bar, as every
 * Jellyboost screen draws its own tabs, in place of the modern layout's view menu. The row is web's tab strip,
 * filled through mainTabsManager like Home's; picking a chip sets the view's `tab` parameter.
 */
export function useLibraryViewChips(pageId: string) {
    const isJellyboostChrome = useJellyboostChrome();
    const { pathname } = useLocation();
    const { activeTab, searchParams, setSearchParams } = useCurrentTab();
    const route = LibraryRoutes.find(r => r.path === pathname);
    const views = route?.views;
    const selected = views?.findIndex(v => v.index === activeTab) ?? -1;

    // The strip keeps the listener it was built with: it calls the latest navigation through this ref
    const onSelect = useRef<(index: number) => void>(() => { /* not built yet */ });
    onSelect.current = (index: number) => {
        const view = views?.[index];
        if (!view || view.index === activeTab) return;
        searchParams.set('tab', `${view.index}`);
        setSearchParams(searchParams);
    };

    useEffect(() => {
        if (!isJellyboostChrome || !views || selected < 0) return;
        const getChips = () => views.map(v => ({ name: globalize.translate(v.label) }));
        const onTabChange = (e: TabChangeEvent) => onSelect.current(e.detail.selectedTabIndex);
        const page = document.getElementById(pageId);
        if (!page) return;

        let isCancelled = false;
        import('components/maintabsmanager').then(mainTabsManager => {
            if (isCancelled) return;
            mainTabsManager.setTabs(
                page,
                selected,
                getChips,
                null,
                null,
                onTabChange,
                true
            );
        }).catch(err => console.error('[useLibraryViewChips] failed to set the view chips', err));

        return () => {
            isCancelled = true;
        };
    }, [ isJellyboostChrome, pageId, selected, views ]);

    return isJellyboostChrome;
}
