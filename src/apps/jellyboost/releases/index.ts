import { isSupportedType } from 'jellyboost/releases/format';
import type { StreamLike } from 'jellyboost/releases/tracks';

import { renderInLegacyView } from '../renderReact';
import ReleasesPanel from './ReleasesPanel';

const mounted = new Map<HTMLElement, () => void>();

/**
 * Mounts the "better version" panel into the element the item details page provides. Calling it again
 * (another item, a reload) replaces the previous panel; unsupported item types get none.
 */
export function loadJellyboostReleases(
    elem: HTMLElement | null,
    item: { Id?: string | null, Type?: string | null, MediaSources?: { MediaStreams?: StreamLike[] | null }[] | null }
) {
    if (!elem) return;
    mounted.get(elem)?.();
    mounted.delete(elem);
    if (!item.Id || !isSupportedType(item.Type)) return;

    mounted.set(elem, renderInLegacyView(ReleasesPanel, { itemId: item.Id, streams: item.MediaSources?.[0]?.MediaStreams }, elem));
}

/** Unmounts the panel inside `container` (the details page was destroyed). */
export function destroyJellyboostReleases(container: HTMLElement) {
    for (const [ elem, unmount ] of mounted) {
        if (container.contains(elem) || !elem.isConnected) {
            unmount();
            mounted.delete(elem);
        }
    }
}
