import { renderInLegacyView } from '../renderReact';
import KeepForeverDetailButton from './KeepForeverDetailButton';

const mounted = new Map<HTMLElement, () => void>();

/**
 * Mounts the "Keep forever" button into the element the item details page provides, right before the favourite heart.
 * Calling it again (another item, a reload) replaces the previous button; the button renders nothing when it does not apply.
 */
export function loadJellyboostKeepForever(elem: HTMLElement | null, item: { Id?: string | null, Type?: string | null }) {
    if (!elem) return;
    mounted.get(elem)?.();
    mounted.delete(elem);
    if (!item.Id) return;

    mounted.set(elem, renderInLegacyView(KeepForeverDetailButton, { item: { Id: item.Id, Type: item.Type } }, elem));
}

/** Unmounts the button inside `container` (the details page was destroyed). */
export function destroyJellyboostKeepForever(container: HTMLElement) {
    for (const [ elem, unmount ] of mounted) {
        if (container.contains(elem) || !elem.isConnected) {
            unmount();
            mounted.delete(elem);
        }
    }
}
