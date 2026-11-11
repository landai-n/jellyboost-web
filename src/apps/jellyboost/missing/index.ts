import escapeHtml from 'escape-html';

import toast from 'components/toast/toast';
import { discoverApi } from 'jellyboost/discover/client';
import { episodePlaceholders, isMoving, placeAmong, seasonPlaceholders, type Placed } from 'jellyboost/missing/place';
import type { MissingEpisode, MissingRequestBody, MissingResponse, MissingSeason, MissingState } from 'jellyboost/missing/types';
import globalize from 'lib/globalize';
import { toLocaleDateString } from 'scripts/datetime';

import './missing.scss';

/** How often a page with something requested or downloading asks again. */
const REFRESH_MS = 15_000;

interface PageItem {
    Id?: string | null
    Type?: string | null
}

interface ChildItem {
    Id?: string | null
    IndexNumber?: number | null
}

const running = new Map<HTMLElement, () => void>();

/**
 * Lists what a series lacks next to what Jellyfin has, greyed out: missing season cards on a series page, missing and upcoming
 * episode rows on a season page, each with a Request button for users who may request. Call it after the page has drawn its
 * seasons or episodes into `container`; calling it again (a reload) replaces what it drew. Nothing is drawn when the server has
 * nothing to say (no jellyboost-grab, no TMDB id).
 */
export function decorateJellyboostMissing(container: HTMLElement | null, item: PageItem, children: ChildItem[]) {
    if (!container) return;
    stop(container);
    if (!item.Id || (item.Type !== 'Series' && item.Type !== 'Season')) return;

    const itemId = item.Id;
    const isSeries = item.Type === 'Series';
    const real: Placed[] = children
        .filter((c): c is { Id: string, IndexNumber: number } => !!c.Id && typeof c.IndexNumber === 'number')
        .map(c => ({ id: c.Id, number: c.IndexNumber }));
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const draw = async () => {
        clearTimeout(timer);
        let data: MissingResponse;
        try {
            data = await discoverApi.missing(itemId);
        } catch {
            return; // no jellyboost-grab, no TMDB id: the page stays as Jellyfin draws it
        }
        if (!alive) return;

        for (const old of container.querySelectorAll('.jbMissing, .jbMissingCount')) old.remove();
        if (isSeries) {
            drawSeasons(container, data, real);
        } else {
            drawEpisodes(container, data, real);
        }

        const moving = data.seasons.some(s => isMoving(s.state) || s.episodes?.some(e => isMoving(e.state)));
        if (moving) {
            timer = setTimeout(() => {
                void draw();
            }, REFRESH_MS);
        }
    };

    const onClick = (event: Event) => {
        const button = (event.target as HTMLElement).closest<HTMLElement>('[data-jb-request]');
        if (!button || !container.contains(button)) return;
        event.preventDefault();
        event.stopPropagation();
        if (button.getAttribute('aria-disabled') === 'true') return;

        const body = requestBodyOf(button);
        if (!body) return;
        button.setAttribute('aria-disabled', 'true');
        button.classList.add('jbMissing-busy');
        discoverApi.requestMissing(itemId, body)
            .then(() => {
                toast(confirmation(body));
                void draw();
            })
            .catch((e: unknown) => {
                button.removeAttribute('aria-disabled');
                button.classList.remove('jbMissing-busy');
                toast(e instanceof Error ? e.message : globalize.translate('JellyboostMissingRequestFailed'));
            });
    };

    container.addEventListener('click', onClick);
    running.set(container, () => {
        alive = false;
        clearTimeout(timer);
        container.removeEventListener('click', onClick);
    });
    void draw();
}

/** Stops what was drawn inside `view` (the details page was destroyed). */
export function destroyJellyboostMissing(view: HTMLElement) {
    for (const container of [ ...running.keys() ]) {
        if (view.contains(container) || !container.isConnected) stop(container);
    }
}

function stop(container: HTMLElement) {
    running.get(container)?.();
    running.delete(container);
}

function requestBodyOf(button: HTMLElement): MissingRequestBody | null {
    const season = Number(button.dataset.season);
    if (!season) return null;
    switch (button.dataset.jbRequest) {
        case 'season':
            return { seasons: [ season ] };
        case 'episode':
            return { episodes: [ { season, episode: Number(button.dataset.episode) } ] };
        case 'episodes':
            return {
                episodes: (button.dataset.episodes ?? '').split(',').filter(Boolean).map(n => ({ season, episode: Number(n) }))
            };
        default:
            return null;
    }
}

function confirmation(body: MissingRequestBody): string {
    const episodes = body.episodes?.length ?? 0;
    if (body.seasons?.length) return globalize.translate('JellyboostMissingRequestedSeason', body.seasons[0]);
    return episodes === 1 ?
        globalize.translate('JellyboostMissingRequestedEpisode') :
        globalize.translate('JellyboostMissingRequestedEpisodes', episodes);
}

/** The label of a state, as a badge or the end of a row. */
function stateLabel(state: MissingState, progress: number | null, missingCount = 0): string {
    switch (state) {
        case 'downloading':
            return globalize.translate('JellyboostMissingDownloading', Math.round((progress ?? 0) * 100));
        case 'requested':
            return globalize.translate('JellyboostRequested');
        case 'upcoming':
            return globalize.translate('JellyboostMissingUpcoming');
        case 'partial':
            return globalize.translate('JellyboostMissingCount', missingCount);
        default:
            return globalize.translate('JellyboostMissingBadge');
    }
}

/** The real card or row of an item: a direct child of the container. */
function childOf(container: HTMLElement, id: string): Element | undefined {
    return [ ...container.children ].find(c => c.getAttribute('data-id') === id);
}

function insert(container: HTMLElement, elem: HTMLElement, beforeId: string | null) {
    const before = beforeId ? childOf(container, beforeId) : undefined;
    if (before) {
        container.insertBefore(elem, before);
    } else {
        container.appendChild(elem);
    }
}

function fromHtml(html: string): HTMLElement {
    const template = document.createElement('template');
    template.innerHTML = html.trim();
    return template.content.firstElementChild as HTMLElement;
}

/** The classes of the first real element matching `selector`, without those that make it clickable or lazy. */
function classesLike(container: HTMLElement, selector: string, fallback: string): string {
    const elem = container.querySelector(selector);
    if (!elem) return fallback;
    return [ ...elem.classList ].filter(c => ![ 'itemAction', 'listItem-button', 'lazy', 'lazy-image-fadein-fast', 'lazy-hidden' ].includes(c)).join(' ');
}

// ---- series page: season cards --------------------------------------------------------------

function drawSeasons(container: HTMLElement, data: MissingResponse, real: Placed[]) {
    const realByNumber = new Map(real.map(r => [ r.number, r.id ]));

    // a season Jellyfin partly has: a badge on its own card
    for (const season of data.seasons) {
        const id = realByNumber.get(season.seasonNumber);
        if (!id || season.state === 'available') continue;
        const scalable = childOf(container, id)?.querySelector('.cardScalable');
        if (!scalable) continue;
        scalable.appendChild(fromHtml(`<div class="jbMissingCount jbMissingBadge jbMissingBadge-${season.state}">${escapeHtml(stateLabel(season.state, season.progress, season.missingCount))}</div>`));
    }

    const cardClass = classesLike(container, '.card', 'card overflowPortraitCard card-hoverable');
    const boxClass = classesLike(container, '.cardBox', 'cardBox cardBox-bottompadded');
    const padderClass = classesLike(container, '.cardPadder', 'cardPadder cardPadder-overflowPortrait');
    const textClass = container.querySelector('.cardText.cardTextCentered') ? 'cardText cardTextCentered' : 'cardText';

    for (const { item: season, before } of placeAmong(real, seasonPlaceholders(data.seasons), s => s.seasonNumber)) {
        insert(container, seasonCard(season, data.canRequest, { cardClass, boxClass, padderClass, textClass }), before);
    }
}

function seasonCard(season: MissingSeason, canRequest: boolean, classes: { cardClass: string, boxClass: string, padderClass: string, textClass: string }): HTMLElement {
    const name = season.name || globalize.translate('JellyboostSeason', season.seasonNumber);
    const requestable = canRequest && season.missingCount > 0 && (season.state === 'missing' || season.state === 'partial');
    const label = stateLabel(season.state, season.progress, season.missingCount);
    const hint = requestable ? globalize.translate('JellyboostMissingTapToRequest') : episodesLabel(season.episodeCount);
    const poster = requestable ?
        `<button type="button" class="jbMissingPoster jbMissingPoster-requestable" data-jb-request="season" data-season="${season.seasonNumber}" title="${escapeHtml(globalize.translate('JellyboostRequest'))} – ${escapeHtml(name)}">` :
        '<div class="jbMissingPoster">';
    const posterEnd = requestable ? '</button>' : '</div>';
    const icon = requestable ? 'add' : iconOf(season.state);
    return fromHtml(`<div class="${classes.cardClass} jbMissing jbMissingCard" data-jb-season="${season.seasonNumber}">
        <div class="${classes.boxClass}">
            <div class="cardScalable">
                <div class="${classes.padderClass}"></div>
                ${poster}<span class="material-icons jbMissingPosterIcon ${icon}" aria-hidden="true"></span>${posterEnd}
                <div class="jbMissingBadge jbMissingBadge-${season.state}">${escapeHtml(label)}</div>
            </div>
            <div class="${classes.textClass} cardText-first"><bdi>${escapeHtml(name)}</bdi></div>
            <div class="${classes.textClass} cardText-secondary"><bdi>${escapeHtml(hint)}</bdi></div>
        </div>
    </div>`);
}

function iconOf(state: MissingState): string {
    switch (state) {
        case 'downloading': return 'downloading';
        case 'requested': return 'schedule';
        case 'upcoming': return 'event';
        default: return 'add';
    }
}

function episodesLabel(count: number): string {
    return count === 1 ? globalize.translate('JellyboostOneEpisode') : globalize.translate('JellyboostEpisodes', count);
}

// ---- season page: episode rows --------------------------------------------------------------

function drawEpisodes(container: HTMLElement, data: MissingResponse, real: Placed[]) {
    const season = data.seasons[0];
    if (!season) return;

    if (!data.episodesKnown) {
        // only whole seasons can be asked for
        if (season.missingCount > 0) container.appendChild(seasonBar(season, data.canRequest));
        return;
    }

    const rowClass = classesLike(container, '.listItem', 'listItem listItem-border listItem-largeImage');
    const imageClass = classesLike(container, '.listItemImage', 'listItemImage listItemImage-large');
    const placeholders = episodePlaceholders(season);
    for (const { item: episode, before } of placeAmong(real, placeholders, e => e.episode)) {
        insert(container, episodeRow(episode, data.canRequest, rowClass, imageClass), before);
    }

    const requestable = placeholders.filter(e => e.state === 'missing');
    if (data.canRequest && requestable.length > 1) {
        container.insertBefore(allBar(season.seasonNumber, requestable), container.firstChild);
    }
}

function episodeRow(episode: MissingEpisode, canRequest: boolean, rowClass: string, imageClass: string): HTMLElement {
    const title = `${episode.episode}. ${episode.name || globalize.translate('JellyboostMissingEpisode', episode.episode)}`;
    const date = airDateLabel(episode.airDate);
    const label = stateLabel(episode.state, episode.progress);
    const withButton = canRequest && episode.state === 'missing';
    // the state is said once: next to the date beside a Request button, else by the badge
    const secondary = [ episode.state === 'upcoming' && date ? globalize.translate('JellyboostMissingAirs', date) : date, withButton ? label : null ]
        .filter(Boolean).join(' · ');
    // rows built with a content wrapper (the season page's large rows) lay out their parts inside it
    const wrapped = rowClass.split(' ').includes('listItem-withContentWrapper');
    const action = withButton ?
        `<button is="emby-button" type="button" class="raised button-submit jbMissingRequest" data-jb-request="episode" data-season="${episode.season}" data-episode="${episode.episode}">
            <span>${escapeHtml(globalize.translate('JellyboostRequest'))}</span>
        </button>` :
        `<span class="jbMissingBadge jbMissingBadge-${episode.state} jbMissingRowBadge">${escapeHtml(label)}</span>`;
    const parts = `<div class="${imageClass} jbMissingThumb"><span class="material-icons ${iconOf(episode.state)}" aria-hidden="true"></span></div>
        <div class="listItemBody">
            <div class="listItemBodyText"><bdi>${escapeHtml(title)}</bdi></div>
            <div class="secondary listItemBodyText">${escapeHtml(secondary)}</div>
        </div>
        <div class="listViewUserDataButtons jbMissingRowAction">${action}</div>`;
    return fromHtml(`<div class="${rowClass} jbMissing jbMissingRow jbMissingRow-${episode.state}" data-jb-episode="${episode.episode}">
        ${wrapped ? `<div class="listItem-content">${parts}</div>` : parts}
    </div>`);
}

function allBar(seasonNumber: number, episodes: MissingEpisode[]): HTMLElement {
    return fromHtml(`<div class="jbMissing jbMissingBar">
        <span class="jbMissingBarText">${escapeHtml(globalize.translate('JellyboostMissingEpisodesCount', episodes.length))}</span>
        <button is="emby-button" type="button" class="raised button-submit jbMissingRequest" data-jb-request="episodes" data-season="${seasonNumber}" data-episodes="${episodes.map(e => e.episode).join(',')}">
            <span>${escapeHtml(globalize.translate('JellyboostMissingRequestAll', episodes.length))}</span>
        </button>
    </div>`);
}

function seasonBar(season: MissingSeason, canRequest: boolean): HTMLElement {
    const button = canRequest && (season.state === 'missing' || season.state === 'partial') ?
        `<button is="emby-button" type="button" class="raised button-submit jbMissingRequest" data-jb-request="season" data-season="${season.seasonNumber}">
            <span>${escapeHtml(globalize.translate('JellyboostMissingRequestSeason'))}</span>
        </button>` :
        `<span class="jbMissingBadge jbMissingBadge-${season.state}">${escapeHtml(stateLabel(season.state, season.progress))}</span>`;
    return fromHtml(`<div class="jbMissing jbMissingBar">
        <span class="jbMissingBarText">${escapeHtml(globalize.translate('JellyboostMissingEpisodesCount', season.missingCount))}</span>
        ${button}
    </div>`);
}

/** `2026-10-08` in the user's words; the date is a calendar day, not a UTC instant. */
function airDateLabel(airDate: string | null): string | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(airDate ?? '');
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return toLocaleDateString(date, { year: 'numeric', month: 'short', day: 'numeric' });
}
