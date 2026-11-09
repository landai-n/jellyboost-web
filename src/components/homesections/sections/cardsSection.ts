import escapeHtml from 'escape-html';

import layoutManager from 'components/layoutManager';

import type { SectionContainerElement, SectionOptions } from './section';

export interface CardsSectionInfo {
    /** The row's heading, already translated. */
    title: string
    /** Where the heading leads ("see all"); none on TV, where headings are not focusable. */
    href?: string
    /** Events the items container refreshes on (`data-monitor`). */
    monitor?: string
}

/**
 * JELLYBOOST: the markup every home card row shares (heading, then a scroller or a wrapping grid of cards),
 * filled later by the items container from `fetchData` and `getItemsHtml`.
 */
export function renderCardsSection(
    elem: HTMLElement,
    { title, href, monitor }: CardsSectionInfo,
    fetchData: SectionContainerElement['fetchData'],
    getItemsHtml: SectionContainerElement['getItemsHtml'],
    options: SectionOptions
) {
    const heading = '<h2 class="sectionTitle sectionTitle-cards">' + escapeHtml(title) + '</h2>';
    let html = '<div class="sectionTitleContainer sectionTitleContainer-cards padded-left">';
    if (href && !layoutManager.tv) {
        html += '<a is="emby-linkbutton" href="' + href + '" class="more button-flat button-flat-mini sectionTitleTextButton">';
        html += heading;
        html += '<span class="material-icons chevron_right" aria-hidden="true"></span>';
        html += '</a>';
    } else {
        html += heading;
    }
    html += '</div>';

    const monitorAttr = monitor ? ' data-monitor="' + monitor + '"' : '';
    if (options.enableOverflow) {
        html += '<div is="emby-scroller" class="padded-top-focusscale padded-bottom-focusscale" data-centerfocus="true">';
        html += '<div is="emby-itemscontainer" class="itemsContainer scrollSlider focuscontainer-x"' + monitorAttr + '></div>';
        html += '</div>';
    } else {
        html += '<div is="emby-itemscontainer" class="itemsContainer focuscontainer-x padded-left padded-right vertical-wrap"' + monitorAttr + '></div>';
    }

    elem.innerHTML = html;

    const itemsContainer: SectionContainerElement | null = elem.querySelector('.itemsContainer');
    if (!itemsContainer) return;
    itemsContainer.fetchData = fetchData;
    itemsContainer.getItemsHtml = getItemsHtml;
    itemsContainer.parentContainer = elem;
}
