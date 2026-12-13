import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import React, { type FC } from 'react';

import viewsByKind from 'apps/modern/features/libraries/constants/views';
import Page from 'components/Page';
import useCurrentTab from 'hooks/useCurrentTab';
import { useUserViews } from 'hooks/api/useUserViews';

import { libraryTitle, useLibraryViewChips } from 'apps/jellyboost/modern/useLibraryViewChips'; // JELLYBOOST: view chips, title

import LibraryToolbar from './LibraryToolbar';
import PageTabContent from './PageTabContent';

interface LibraryPageProps {
    type: CollectionType
}

const PAGE_IDS: Record<CollectionType, string> = {
    [CollectionType.Books]: 'booksPage',
    [CollectionType.Boxsets]: 'boxsetsPage',
    [CollectionType.Folders]: 'foldersPage', // unused
    [CollectionType.Homevideos]: 'homevideos',
    [CollectionType.Livetv]: 'liveTvPage',
    [CollectionType.Movies]: 'moviesPage',
    [CollectionType.Music]: 'musicPage',
    [CollectionType.Musicvideos]: 'musicvideos',
    [CollectionType.Photos]: 'photosPage', // unused
    [CollectionType.Playlists]: 'playlistsPage',
    [CollectionType.Trailers]: 'trailersPage', // unused
    [CollectionType.Tvshows]: 'tvshowsPage',
    [CollectionType.Unknown]: 'mixed'
};

const PAGE_BACKDROPS: Partial<Record<CollectionType, BaseItemKind[]>> = {
    [CollectionType.Boxsets]: [BaseItemKind.BoxSet],
    [CollectionType.Homevideos]: [BaseItemKind.Video, BaseItemKind.Photo],
    [CollectionType.Movies]: [BaseItemKind.Movie],
    [CollectionType.Music]: [BaseItemKind.MusicArtist],
    [CollectionType.Musicvideos]: [BaseItemKind.MusicVideo],
    [CollectionType.Tvshows]: [BaseItemKind.Series],
    [CollectionType.Unknown]: [BaseItemKind.Movie, BaseItemKind.Series]
};

const LibraryPage: FC<LibraryPageProps> = ({
    type
}) => {
    const { activeTab, libraryId, collectionType } = useCurrentTab();
    const currentTab = viewsByKind[type][activeTab];
    const { data: userViews } = useUserViews();
    const libraryName = userViews?.Items?.find(view => {
        if (libraryId) return view.Id === libraryId;
        if (collectionType) return view.CollectionType === collectionType;
        return false;
    })?.Name;
    // JELLYBOOST: the views are the chip row under the top bar, the toolbar scrolls with the content
    const isJellyboostChrome = useLibraryViewChips(PAGE_IDS[type]);

    return (
        <Page
            key={libraryId}
            id={PAGE_IDS[type]}
            className={'mainAnimatedPage libraryPage pageWithAbsoluteTabs withTabs'}
            backDropType={PAGE_BACKDROPS[type]}
            title={libraryName || libraryTitle(type)} /* JELLYBOOST: never the previous screen's */
        >
            {isJellyboostChrome && <LibraryToolbar />}{/* JELLYBOOST: the toolbar scrolls with the content */}
            <PageTabContent
                key={`${currentTab.viewType}-${libraryId}`}
                currentTab={currentTab}
                parentId={libraryId}
            />
        </Page>
    );
};

export default LibraryPage;
