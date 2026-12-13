import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import { useQuery } from '@tanstack/react-query';

import { appRouter } from 'components/router/appRouter';
import { useApi } from 'hooks/useApi';
import { useUserViews } from 'hooks/api/useUserViews';
import { getLibraryIcon } from 'utils/image';

export interface NavLibrary {
    id: string
    name: string
    icon: string
    href: string
    count?: number
}

/** What a library's count counts: titles, not files (a show is one item, not its episodes). */
const COUNTED_KINDS: Partial<Record<string, BaseItemKind[]>> = {
    [CollectionType.Movies]: [ BaseItemKind.Movie ],
    [CollectionType.Tvshows]: [ BaseItemKind.Series ],
    [CollectionType.Music]: [ BaseItemKind.MusicAlbum ],
    [CollectionType.Musicvideos]: [ BaseItemKind.MusicVideo ],
    [CollectionType.Boxsets]: [ BaseItemKind.BoxSet ],
    [CollectionType.Books]: [ BaseItemKind.Book ],
    [CollectionType.Homevideos]: [ BaseItemKind.Video, BaseItemKind.Photo ]
};

/** The signed-in user's libraries, as the sidebar and the Libraries menu list them, with item counts. */
export function useLibraries(): NavLibrary[] {
    const { api, user } = useApi();
    const { data: views } = useUserViews({ userId: user?.Id });

    const items = views?.Items ?? [];
    const ids = items.map(i => i.Id).join(',');

    const { data: counts } = useQuery({
        queryKey: [ 'JellyboostNav', 'counts', user?.Id, ids ],
        queryFn: async ({ signal }) => {
            const entries = await Promise.all(items.map(async view => {
                const kinds = view.CollectionType ? COUNTED_KINDS[view.CollectionType] : undefined;
                if (!view.Id || !kinds) return [ view.Id, undefined ] as const;
                const { data } = await getLibraryApi(api!).getItems({
                    userId: user?.Id,
                    parentId: view.Id,
                    includeItemTypes: kinds,
                    recursive: true,
                    limit: 0,
                    enableTotalRecordCount: true
                }, { signal });
                return [ view.Id, data.TotalRecordCount ] as const;
            }));
            return Object.fromEntries(entries) as Record<string, number | undefined>;
        },
        enabled: !!api && !!user?.Id && items.length > 0,
        staleTime: 5 * 60 * 1000
    });

    return items.filter(i => i.Id).map(view => ({
        id: view.Id!,
        name: view.Name ?? '',
        icon: getLibraryIcon(view.CollectionType),
        href: appRouter.getRouteUrl(view, { context: view.CollectionType }),
        count: counts?.[view.Id!]
    }));
}
