import { renderInLegacyView } from '../renderReact';
import LeavingPanel from './LeavingPanel';

const mounted = new Map<HTMLElement, () => void>();

/**
 * Mounts the "leaving soon" panel into the element the item details page provides. Calling it again (another item, a
 * reload) replaces the previous panel. The panel shows nothing for a title that is not leaving.
 */
export function loadJellyboostLeaving(
    elem: HTMLElement | null,
    item: { Id?: string | null, Type?: string | null, SeasonId?: string | null }
) {
    if (!elem) return;
    mounted.get(elem)?.();
    mounted.delete(elem);
    if (!item.Id || ![ 'Movie', 'Season', 'Episode', 'Series' ].includes(item.Type ?? '')) return;

    mounted.set(elem, renderInLegacyView(LeavingPanel, { item: { Id: item.Id, Type: item.Type, SeasonId: item.SeasonId } }, elem));
}

/** Unmounts the panel inside `container` (the details page was destroyed). */
export function destroyJellyboostLeaving(container: HTMLElement) {
    for (const [ elem, unmount ] of mounted) {
        if (container.contains(elem) || !elem.isConnected) {
            unmount();
            mounted.delete(elem);
        }
    }
}
