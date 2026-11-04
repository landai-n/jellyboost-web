import { keepForeverStore } from '../../../jellyboost/prune/keepForever';
import { supportsKeepForever } from '../../../jellyboost/prune/keepForeverStore';

export interface KeepForeverButtonItem {
    Id?: string | null
    ServerId?: string | null
    Type?: string | null
}

/**
 * The ∞ button of cards, list rows and other places that show the watched/favourite buttons, as markup for the
 * `emby-keepforeverbutton` element. Empty for items that cannot be kept (episodes, people, music, folders) and when the
 * server has no such feature. The button hides itself until the state of the title is known (one batched request for
 * every button of the page) and for people who may neither change nor see it.
 *
 * @param item The item (movie, series or season).
 * @param cssClass Classes of the button, as for the neighbouring heart.
 * @param iconClass Classes of the icon besides `material-icons all_inclusive`.
 */
export function keepForeverButtonHtml(item: KeepForeverButtonItem, cssClass: string, iconClass = ''): string {
    if (!item.Id || !supportsKeepForever(item.Type) || keepForeverStore.isAvailable() === false) return '';

    void import('./emby-keepforeverbutton');
    const icon = `material-icons ${iconClass} all_inclusive`.replace(/ {2}/g, ' ');
    return `<button is="emby-keepforeverbutton" type="button" data-action="none" class="${cssClass}" data-id="${item.Id}" data-serverid="${item.ServerId ?? ''}" data-itemtype="${item.Type}" style="display:none"><span class="${icon}" aria-hidden="true"></span></button>`;
}
