import type { HomeInfo } from './types';

/** Home section ids, in the style of `HomeSectionType` (they never come from the user's settings). */
export const JELLYBOOST_RECOMMENDED_SECTION = 'jellyboostrecommended';
export const JELLYBOOST_DISCOVER_SECTION = 'jellyboostdiscover';
export const JELLYBOOST_LEAVING_SECTION = 'jellyboostleaving';

/** What the home page knows about the Jellyboost rows: the Discover settings, and whether titles are leaving soon. */
export interface JellyboostHome extends HomeInfo {
    /** There are titles leaving soon that this user can see: "Leaving Jellyboost soon" comes first. */
    leaving?: boolean
}

/**
 * Adds the Jellyboost rows to the sections the user has. "Leaving Jellyboost soon" comes first of all, and only when
 * something is leaving. The two Discover rows come after all of them by default, or after section N when the admin set a
 * position; "Recommended for you" comes before the service tiles. Rows the admin turned off are not added. `sections` is
 * not modified.
 */
export function withJellyboostSections(sections: string[], home: JellyboostHome | null | undefined): string[] {
    if (!home) return sections;

    const extra: string[] = [];
    if (home.recommendations) extra.push(JELLYBOOST_RECOMMENDED_SECTION);
    if (home.show) extra.push(JELLYBOOST_DISCOVER_SECTION);

    let result = sections;
    if (extra.length) {
        const at = home.position >= 0 ? Math.min(home.position + 1, sections.length) : sections.length;
        result = [ ...sections.slice(0, at), ...extra, ...sections.slice(at) ];
    }

    return home.leaving ? [ JELLYBOOST_LEAVING_SECTION, ...result ] : result;
}
