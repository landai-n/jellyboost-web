import type { HomeInfo } from './types';

/** Home section ids, in the style of `HomeSectionType` (they never come from the user's settings). */
export const JELLYBOOST_RECOMMENDED_SECTION = 'jellyboostrecommended';
export const JELLYBOOST_DISCOVER_SECTION = 'jellyboostdiscover';

/**
 * Adds the two Discover rows to the sections the user has: after all of them by default, or after
 * section N when the admin set a position. "Recommended for you" comes before the service tiles.
 * Rows the admin turned off are not added. `sections` is not modified.
 */
export function withJellyboostSections(sections: string[], home: HomeInfo | null | undefined): string[] {
    if (!home) return sections;

    const extra: string[] = [];
    if (home.recommendations) extra.push(JELLYBOOST_RECOMMENDED_SECTION);
    if (home.show) extra.push(JELLYBOOST_DISCOVER_SECTION);
    if (!extra.length) return sections;

    const at = home.position >= 0 ? Math.min(home.position + 1, sections.length) : sections.length;
    return [ ...sections.slice(0, at), ...extra, ...sections.slice(at) ];
}
