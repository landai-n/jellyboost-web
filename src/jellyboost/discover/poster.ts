import type { DiscoverItem } from './types';

/** A TMDB image in one of its renditions. */
export const tmdbImage = (path: string | null | undefined, size: 'w300' | 'w342' | 'w780' | 'w1280'): string | undefined =>
    path ? `https://image.tmdb.org/t/p/${size}${path}` : undefined;

/** Builds the URL of a library item's Primary image with a given tag. */
export type LibraryImageUrl = (itemId: string, tag: string, maxWidth: number) => string | undefined;

/**
 * The poster of a Discover title: the library's own image when the title is there (the one this user sees on its page), else
 * the TMDB poster the server picked as the one the library will save.
 */
export function posterUrl(item: Pick<DiscoverItem, 'jellyfinId' | 'posterImageTag' | 'posterPath'>, build: LibraryImageUrl): string | undefined {
    if (item.jellyfinId && item.posterImageTag) {
        const url = build(item.jellyfinId, item.posterImageTag, 400);
        if (url) return url;
    }

    return tmdbImage(item.posterPath, 'w342');
}
