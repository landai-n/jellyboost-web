/**
 * JELLYBOOST: hover previews. Resting the mouse on a movie, series or episode card in a row widens that card
 * in place (its neighbours slide aside) and plays the trailer (movies, series) or the episode from its start
 * inside it, muted by default.
 *
 * Start-up is hidden rather than waited for: the item and its media start loading the moment the pointer
 * settles on a card (well before it widens), files the browser can read are played as they are (no server
 * work), and while the first frame is on its way the card shows the title's backdrop drifting slowly, so the
 * widening, the backdrop and the video read as one motion.
 *
 * Discover's posters get it too: titles of the library as above, the others with their TMDB trailer.
 *
 * Where the card is decides how it grows (see `Mode`): in a row that scrolls sideways it widens in place and its
 * neighbours slide aside; in a wrapping grid its picture grows over its neighbours, so the grid does not reflow; in a list
 * the video plays inside the row's own thumbnail.
 *
 * Desktop pointers only; TV layout and touch screens never see it.
 */
import ResizeObserver from 'resize-observer-polyfill';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import layoutManager from 'components/layoutManager';
import globalize from 'lib/globalize';
import {
    audioToSwitchTo,
    directMime,
    expandedWidth,
    youTubeTrailers,
    playsItself,
    PREVIEW_TYPES,
    type PreviewItem
} from './source';
import './hoverPreview.scss';

/** Pointer has to rest this long before anything loads (skips cards merely crossed). */
const WARM_DELAY_MS = 120;
/** ...and this long (from the first touch) before the card widens. */
const OPEN_DELAY_MS = 480;
const EXPAND_MS = 320;
/**
 * YouTube paints its title bar over the very first moments: stay on the backdrop that long after it plays. (Its centre pause
 * button stays about 3 s more and no player command dismisses it; waiting for it was too slow, so it shows, shrunk.)
 */
const YOUTUBE_REVEAL_MS = 700;
const MUTED_KEY = 'jb-hoverPreview-muted';
const YOUTUBE_ORIGIN = 'https://www.youtube-nocookie.com';
/**
 * YouTube draws its title bar, logo, pause button and "more videos" at a fixed pixel size, so in a card-sized player they cover
 * the picture. The player is laid out at 1080p (also the stream quality YouTube picks from the player size) and shrunk to the
 * card, where they become specks, and cropped by YOUTUBE_CROP so the bars along the edges fall outside the card.
 */
const YOUTUBE_FRAME = { width: 1920, height: 1080 };
const YOUTUBE_CROP = 1.12;
/** Discover posters (PosterCard): `data-jb-preview` is "movie/123", plus the library id when the title is there. */
const DISCOVER_CARD = '.jbd-card[data-jb-preview]';
const TMDB_BACKDROP = 'https://image.tmdb.org/t/p/w1280';

/* eslint-disable @typescript-eslint/no-explicit-any -- the legacy apiclient is loosely typed */
type ApiClient = Record<string, any>;
type Item = PreviewItem & Record<string, any>;
type HlsInstance = { destroy(): void, loadSource(url: string): void, attachMedia(el: HTMLMediaElement): void };
/* eslint-enable @typescript-eslint/no-explicit-any */

/** row: widens in its sideways row. grid: grows over its neighbours. list: plays in the row's thumbnail. */
type Mode = 'row' | 'grid' | 'list';

/** A row of a list view (season episodes, libraries in list view, playlists). */
const LIST_ITEM = '.listItem[data-id]';
/** A list row's thumbnail narrower than this is too small to watch anything in. */
const LIST_MIN_WIDTH = 120;
/** A floating card keeps this far from its grid's edges. */
const GRID_MARGIN = 8;

interface Session {
    card: HTMLElement
    mode: Mode
    /** The picture: what the layer covers, and what grows in a grid. */
    scalable: HTMLElement
    apiClient: ApiClient
    layer?: HTMLElement
    backdrop?: HTMLImageElement
    muteBtn?: HTMLButtonElement
    video?: HTMLVideoElement
    iframe?: HTMLIFrameElement
    hls?: HlsInstance
    playSessionId?: string
    item?: Item
    opened: boolean
    closed: boolean
    timers: number[]
    onYouTubeMessage?: (e: MessageEvent) => void
    resizeObserver?: ResizeObserver
    revealYouTube?: () => void
    /** In a grid: the picture's own width, and how far the grown one reaches past it on the left (negative) and right. */
    grown?: { width: number, left: number, right: number }
}

let enabled = false;
let current: Session | null = null;
let ignoreScrollUntil = 0;
let sessionCount = 0;
const items = new Map<string, Promise<Item>>();
const discoverTrailers = new Map<string, Promise<string | null>>();
let hlsModule: Promise<{ default: any }> | null = null; // eslint-disable-line @typescript-eslint/no-explicit-any

/* ── small helpers ─────────────────────────────────────────────────────── */

function storedMuted(): boolean {
    try {
        return localStorage.getItem(MUTED_KEY) !== 'false';
    } catch {
        return true;
    }
}

function storeMuted(muted: boolean) {
    try {
        localStorage.setItem(MUTED_KEY, String(muted));
    } catch {
        // private mode: the choice lasts for this page only
    }
}

function canPreview(): boolean {
    return !layoutManager.tv
        && window.matchMedia('(hover: hover) and (pointer: fine)').matches
        // a video is on screen: no preview playing under it
        && !document.querySelector('.videoPlayerContainer:not(.hide)');
}

function previewCard(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element)) return null;
    const discover = target.closest<HTMLElement>(DISCOVER_CARD);
    if (discover) return discover.closest('.jbd-row, .jbd-grid') && discover.querySelector('.jbd-art > img') ? discover : null;
    const listItem = target.closest<HTMLElement>(LIST_ITEM);
    if (listItem) {
        const thumb = listItem.querySelector('.listItemImage');
        const fits = !!thumb && thumb.getBoundingClientRect().width >= LIST_MIN_WIDTH;
        return fits && PREVIEW_TYPES.includes(listItem.dataset.type ?? '') ? listItem : null;
    }
    const card = target.closest<HTMLElement>('.card[data-id]');
    if (!card || !PREVIEW_TYPES.includes(card.dataset.type ?? '')) return null;
    if (!card.closest('.scrollSlider, .itemsContainer')) return null;
    if (card.querySelector('.itemSelectionPanel') || !card.querySelector('.cardScalable')) return null;
    return card;
}

function modeOf(card: HTMLElement): Mode {
    if (card.matches(LIST_ITEM)) return 'list';
    return card.closest('.scrollSlider, .jbd-row') ? 'row' : 'grid';
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent?: HTMLElement): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag);
    e.className = className;
    parent?.appendChild(e);
    return e;
}

function setMuteButton(btn: HTMLButtonElement, muted: boolean) {
    btn.innerHTML = `<span class="material-icons ${muted ? 'volume_off' : 'volume_up'}" aria-hidden="true"></span>`;
    btn.title = globalize.translate(muted ? 'Unmute' : 'Mute');
    btn.setAttribute('aria-label', btn.title);
}

function getItem(apiClient: ApiClient, id: string): Promise<Item> {
    const key = `${apiClient.serverId()}|${id}`;
    let p = items.get(key);
    if (!p) {
        p = apiClient.getItem(apiClient.getCurrentUserId(), id) as Promise<Item>;
        p.catch(() => items.delete(key));
        items.set(key, p);
        // the item changes (played state, new trailers): never keep it long
        window.setTimeout(() => items.delete(key), 5 * 60 * 1000);
    }
    return p;
}

function backdropUrl(apiClient: ApiClient, item: Item): string | null {
    const opts = { maxWidth: 1280, quality: 90 };
    if (item.Type === 'Episode' && item.ImageTags?.Primary) {
        return apiClient.getScaledImageUrl(item.Id, { ...opts, type: 'Primary', tag: item.ImageTags.Primary });
    }
    if (item.BackdropImageTags?.length) {
        return apiClient.getScaledImageUrl(item.Id, { ...opts, type: 'Backdrop', tag: item.BackdropImageTags[0] });
    }
    if (item.ParentBackdropItemId && item.ParentBackdropImageTags?.length) {
        return apiClient.getScaledImageUrl(item.ParentBackdropItemId, { ...opts, type: 'Backdrop', tag: item.ParentBackdropImageTags[0] });
    }
    if (item.ImageTags?.Thumb) {
        return apiClient.getScaledImageUrl(item.Id, { ...opts, type: 'Thumb', tag: item.ImageTags.Thumb });
    }
    return null;
}

/** The YouTube id of a Discover title's trailer, asked from the server once per page. */
function discoverTrailer(apiClient: ApiClient, tmdb: string): Promise<string | null> {
    let p = discoverTrailers.get(tmdb);
    if (!p) {
        p = Promise.resolve(apiClient.getJSON(apiClient.getUrl(`Jellyboost/Discover/Trailer/${tmdb}`)))
            .then((r: { youTubeId?: string | null, YouTubeId?: string | null }) => r?.youTubeId ?? r?.YouTubeId ?? null);
        p.catch(() => discoverTrailers.delete(tmdb));
        discoverTrailers.set(tmdb, p);
    }
    return p;
}

/* ── media ─────────────────────────────────────────────────────────────── */

/** The theme sizes posters with !important: the inline width has to be as strong. */
function setWidth(card: HTMLElement, width: string) {
    card.style.setProperty('width', width, 'important');
}

function reveal(s: Session) {
    if (!s.closed) s.layer?.classList.add('jbHoverPreview-playing');
}

function loadHls(s: Session, video: HTMLVideoElement, url: string) {
    hlsModule ??= import('hls.js/dist/hls.js');
    hlsModule.then(({ default: Hls }) => {
        if (s.closed) return;
        if (Hls.isSupported()) {
            const hls: HlsInstance = new Hls({ startPosition: 0, maxBufferLength: 20, startFragPrefetch: true });
            s.hls = hls;
            hls.attachMedia(video);
            hls.loadSource(url);
        } else {
            video.src = url;
        }
    }).catch(() => undefined);
}

function hlsUrl(s: Session, item: Item, mediaSourceId: string, probe: HTMLVideoElement, audioStreamIndex: number | null): string {
    const hevc = probe.canPlayType('video/mp4; codecs="hvc1.1.6.L120.90"') !== '';
    s.playSessionId = `jbpreview${Date.now().toString(36)}${++sessionCount}`;
    return s.apiClient.getUrl(`Videos/${item.Id}/master.m3u8`, {
        MediaSourceId: mediaSourceId,
        DeviceId: s.apiClient.deviceId(),
        PlaySessionId: s.playSessionId,
        ApiKey: s.apiClient.accessToken(),
        // the video stream is copied when the browser reads it: only the audio is converted
        VideoCodec: hevc ? 'h264,hevc' : 'h264',
        AudioCodec: 'aac',
        TranscodingMaxAudioChannels: 2,
        SegmentContainer: hevc ? 'mp4' : 'ts',
        ...(audioStreamIndex === null ? {} : { AudioStreamIndex: audioStreamIndex }),
        MinSegments: 1,
        BreakOnNonKeyFrames: true,
        StartTimeTicks: 0
    });
}

function newVideo(s: Session): HTMLVideoElement {
    const video = el('video', 'jbHoverPreview-video');
    video.muted = storedMuted();
    video.playsInline = true;
    video.preload = 'auto';
    video.disablePictureInPicture = true;
    s.video = video;
    s.layer?.querySelector('.jbHoverPreview-media')?.appendChild(video);
    video.addEventListener('playing', () => reveal(s), { once: true });
    video.addEventListener('ended', () => s.layer?.classList.remove('jbHoverPreview-playing'));
    return video;
}

/**
 * The trailer the server keeps for previews (Jellyboost.Trailers: a small H.264 MP4 of the YouTube trailer). Plays the
 * moment it is asked; when the server has none (404) or it fails, `fallback` takes over.
 */
function loadStoredTrailer(s: Session, item: Item, fallback: () => void) {
    if (!s.layer) return;
    const video = newVideo(s);
    video.addEventListener('error', () => {
        if (s.closed || s.video !== video) return;
        video.remove();
        s.video = undefined;
        fallback();
        if (s.opened) play(s);
    }, { once: true });
    video.src = s.apiClient.getUrl(`Jellyboost/Trailers/${item.Id}`, { ApiKey: s.apiClient.accessToken() });
}

/** Starts loading a library file (the episode, or a local trailer) into a hidden video element. */
function loadFile(s: Session, item: Item) {
    const source = item.MediaSources?.[0];
    if (!source?.Id || !s.layer) return;

    const video = newVideo(s);
    const mime = directMime(source);
    // the browser plays the file's default audio track: another one (the person's language) goes through the server
    const audio = audioToSwitchTo(source);
    const direct = audio === null && !!mime && video.canPlayType(mime) !== '';
    if (direct) {
        video.src = s.apiClient.getUrl(`Videos/${item.Id}/stream`, {
            static: true,
            MediaSourceId: source.Id,
            ApiKey: s.apiClient.accessToken()
        });
        // the browser said maybe, then could not: let the server convert it
        video.addEventListener('error', () => {
            if (!s.closed && !s.playSessionId) {
                video.removeAttribute('src');
                loadHls(s, video, hlsUrl(s, item, source.Id!, video, audio));
                if (s.opened) play(s);
            }
        }, { once: true });
    } else {
        loadHls(s, video, hlsUrl(s, item, source.Id, video, audio));
    }
}

function youTubeCommand(iframe: HTMLIFrameElement, func: string, args: unknown[] = []) {
    iframe.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), YOUTUBE_ORIGIN);
}

/**
 * Captions would be cropped out of the frame, and stored trailers have none: off. YouTube may still turn them on (muted
 * autoplay, a language other than the browser's), so the captions module is also unloaded once the player runs.
 */
function dropYouTubeCaptions(iframe: HTMLIFrameElement) {
    youTubeCommand(iframe, 'unloadModule', ['captions']);
    youTubeCommand(iframe, 'unloadModule', ['cc']);
}

/** How many of a title's YouTube trailers are tried when one cannot be embedded (removed, blocked here). */
const YOUTUBE_TRIES = 3;

/** Starts the YouTube trailer muted and hidden, so it is already playing when the card opens; the next one if it fails. */
function loadYouTube(s: Session, videoIds: string[]) {
    const videoId = videoIds[0];
    if (!s.layer || !videoId) return;
    const params = [
        'autoplay=1',
        'mute=1',
        'controls=0',
        'rel=0',
        'playsinline=1',
        'modestbranding=1',
        'iv_load_policy=3',
        'cc_load_policy=0',
        'disablekb=1',
        'enablejsapi=1',
        `origin=${encodeURIComponent(window.location.origin)}`
    ].join('&');
    const iframe = el('iframe', 'jbHoverPreview-video jbHoverPreview-youtube');
    iframe.src = `${YOUTUBE_ORIGIN}/embed/${videoId}?${params}`;
    iframe.allow = 'autoplay; encrypted-media';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.tabIndex = -1;
    s.iframe = iframe;

    let playingSince = 0;
    let resumes = 0;
    s.onYouTubeMessage = e => {
        if (e.origin !== YOUTUBE_ORIGIN || e.source !== iframe.contentWindow) return;
        const event = youTubeEvent(e.data);
        if (event === 'onError') {
            dropYouTube(s);
            loadYouTube(s, videoIds.slice(1, YOUTUBE_TRIES));
            return;
        }
        const state = youTubeState(e.data);
        if (state === 1 && !playingSince) {
            playingSince = Date.now();
            dropYouTubeCaptions(iframe);
            if (!storedMuted() && s.opened) youTubeCommand(iframe, 'unMute');
        } else if (state === 1 && revealScheduled) {
            // playing again after a pause
            s.timers.push(window.setTimeout(() => reveal(s), YOUTUBE_REVEAL_MS));
            return;
        } else if (state === 0) {
            // ended: back to the backdrop before YouTube shows its suggestions
            s.layer?.classList.remove('jbHoverPreview-playing');
            return;
        } else if (state === 2) {
            resumeYouTube(s, iframe, ++resumes);
            return;
        }
        maybeRevealYouTube();
    };
    let revealScheduled = false;
    const maybeRevealYouTube = () => {
        if (!playingSince || !s.opened || revealScheduled) return;
        revealScheduled = true;
        const wait = Math.max(0, YOUTUBE_REVEAL_MS - (Date.now() - playingSince));
        s.timers.push(window.setTimeout(() => reveal(s), wait));
    };
    window.addEventListener('message', s.onYouTubeMessage);
    iframe.addEventListener('load', () => {
        // ask the player to report its state
        iframe.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YOUTUBE_ORIGIN);
        dropYouTubeCaptions(iframe);
    }, { once: true });
    s.layer.querySelector('.jbHoverPreview-media')?.appendChild(iframe);
    s.revealYouTube = maybeRevealYouTube;
    fitYouTube(s, iframe);
}

/**
 * YouTube paused on its own (sound refused, a buffering hiccup...) and puts its pause screen over the picture: back to the
 * backdrop, and play on; the second time without sound, which browsers always allow. A few tries, then the backdrop stays.
 */
function resumeYouTube(s: Session, iframe: HTMLIFrameElement, attempt: number) {
    s.layer?.classList.remove('jbHoverPreview-playing');
    if (s.closed || attempt > 3) return;
    if (attempt > 1) {
        youTubeCommand(iframe, 'mute');
        if (s.muteBtn) setMuteButton(s.muteBtn, true);
    }
    youTubeCommand(iframe, 'playVideo');
}

/** The event of a message of the YouTube iframe API (onReady; onError: removed, private, not embeddable...). */
function youTubeEvent(message: unknown): string | undefined {
    if (typeof message !== 'string') return undefined;
    try {
        return JSON.parse(message).event;
    } catch {
        return undefined;
    }
}

/** Removes the YouTube player and what follows it. */
function dropYouTube(s: Session) {
    if (s.onYouTubeMessage) window.removeEventListener('message', s.onYouTubeMessage);
    s.onYouTubeMessage = undefined;
    s.resizeObserver?.disconnect();
    s.resizeObserver = undefined;
    s.revealYouTube = undefined;
    s.iframe?.remove();
    s.iframe = undefined;
}

/** The player state in a message of the YouTube iframe API (1 playing, 0 ended...), else undefined. */
function youTubeState(message: unknown): number | undefined {
    if (typeof message !== 'string') return undefined;
    try {
        const data = JSON.parse(message);
        return data.info?.playerState ?? (data.event === 'onStateChange' ? data.info : undefined);
    } catch {
        return undefined;
    }
}

/** Keeps the 1080p player shrunk to cover the card, also while the card widens. */
function fitYouTube(s: Session, iframe: HTMLIFrameElement) {
    if (!s.layer) return;
    iframe.style.width = `${YOUTUBE_FRAME.width}px`;
    iframe.style.height = `${YOUTUBE_FRAME.height}px`;
    const fit = (width: number, height: number) => {
        const scale = Math.max(width / YOUTUBE_FRAME.width, height / YOUTUBE_FRAME.height) * YOUTUBE_CROP;
        iframe.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
    };
    const rect = s.layer.getBoundingClientRect();
    fit(rect.width, rect.height);
    s.resizeObserver = new ResizeObserver(entries => {
        const box = entries[0]?.contentRect;
        if (box) fit(box.width, box.height);
    });
    s.resizeObserver.observe(s.layer);
}

function play(s: Session) {
    if (s.video) {
        s.video.muted = storedMuted();
        s.video.play().catch(() => {
            // sound refused before any click on the page: play muted
            if (s.closed || !s.video || s.video.muted) return;
            s.video.muted = true;
            if (s.muteBtn) setMuteButton(s.muteBtn, true);
            s.video.play().catch(() => undefined);
        });
    }
    if (s.iframe) {
        if (!storedMuted()) youTubeCommand(s.iframe, 'unMute');
        s.revealYouTube?.();
    }
}

/* ── lifecycle ─────────────────────────────────────────────────────────── */

/** The layer over the card's image: backdrop, media, loading line. */
function buildLayer(s: Session, url: string | null) {
    const layer = el('div', 'jbHoverPreview-layer');
    const backdrop = el('img', 'jbHoverPreview-backdrop', layer);
    backdrop.alt = '';
    backdrop.decoding = 'async';
    if (url) backdrop.src = url;
    el('div', 'jbHoverPreview-media', layer);
    el('div', 'jbHoverPreview-loading', layer);
    s.layer = layer;
    s.backdrop = backdrop;
    // under the card's own overlay (its buttons stay usable), over its image
    const image = s.scalable.querySelector('.cardImageContainer, :scope > img');
    if (image) {
        image.after(layer);
    } else {
        s.scalable.prepend(layer);
    }
}

/** The episode itself; for movies and series the stored preview trailer, else the library's trailer, else YouTube's. */
function loadMedia(s: Session, item: Item) {
    if (playsItself(item)) {
        loadFile(s, item);
        return;
    }
    loadStoredTrailer(s, item, () => {
        loadOtherTrailer(s, item).catch(err => console.debug('[jb hover preview] no trailer', err));
    });
}

/** Without a stored trailer: the library's own trailer, else the YouTube one. */
async function loadOtherTrailer(s: Session, item: Item) {
    if (item.LocalTrailerCount) {
        const trailers: Item[] = await s.apiClient.getLocalTrailers(s.apiClient.getCurrentUserId(), item.Id);
        const first = trailers?.[0];
        if (s.closed) return;
        if (first?.Id) {
            const trailer = first.MediaSources ? first : await getItem(s.apiClient, first.Id);
            if (!s.closed) loadFile(s, trailer);
            return;
        }
    }
    loadYouTube(s, youTubeTrailers(item));
}

/** Loads the item, its backdrop and its media while the pointer rests, before the card widens. */
async function warm(s: Session) {
    const { dataset } = s.card;
    const id = dataset.id ?? dataset.jbPreviewId;
    if (id) {
        const item = await getItem(s.apiClient, id);
        if (s.closed) return;
        s.item = item;
        buildLayer(s, backdropUrl(s.apiClient, item));
        loadMedia(s, item);
    } else if (dataset.jbPreview) {
        // a Discover title outside the library: its TMDB backdrop, then its YouTube trailer
        buildLayer(s, dataset.jbPreviewBackdrop ? TMDB_BACKDROP + dataset.jbPreviewBackdrop : null);
        const videoId = await discoverTrailer(s.apiClient, dataset.jbPreview);
        if (videoId && !s.closed) loadYouTube(s, [videoId]);
    }
}

function scroller(card: HTMLElement): (HTMLElement & { getScrollPosition?: () => number, scrollToPosition?: (pos: number, immediate: boolean) => void }) | null {
    return card.closest('[is="emby-scroller"], .emby-scroller, .jbd-row');
}

/** A card near the row's right edge would grow out of view: scroll the row along with it. */
function keepInView(row: ReturnType<typeof scroller>, overflow: number) {
    if (!row || overflow <= 0) return;
    ignoreScrollUntil = Date.now() + EXPAND_MS + 400;
    if (row.getScrollPosition && row.scrollToPosition) {
        row.scrollToPosition(row.getScrollPosition() + overflow, false);
    } else {
        row.scrollBy({ left: overflow, behavior: 'smooth' });
    }
}

/** Shows the preview: the card widens in its row or grows over its grid; a list row's thumbnail just plays. */
function open(s: Session) {
    if (s.closed || s.opened) return;
    s.opened = true;
    if (s.mode === 'row') {
        widenInRow(s);
    } else if (s.mode === 'grid') {
        growOverGrid(s);
    }
    // the layer may not exist yet when the item is slow: it fades in on its own when it comes
    s.layer?.classList.add('jbHoverPreview-open');
    if (s.layer) addMuteButton(s);
    play(s);
}

/** Widens the card in its row (its neighbours slide aside), then makes sure all of it is in view. */
function widenInRow(s: Session) {
    const { card, scalable } = s;
    const cardRect = card.getBoundingClientRect();
    const imgRect = scalable.getBoundingClientRect();
    const row = scroller(card);
    const rowRect = (row ?? document.documentElement).getBoundingClientRect();
    const target = expandedWidth(imgRect, Math.min(rowRect.width - 48, window.innerWidth * 0.6));
    const delta = target - imgRect.width;

    // freeze the image's height: its padder sizes it from the width
    scalable.style.height = `${imgRect.height}px`;
    setWidth(card, `${cardRect.width}px`);
    card.classList.add('jbHoverPreview-card');
    card.getBoundingClientRect(); // commit the start width before the transition
    card.style.transition = `width ${EXPAND_MS}ms cubic-bezier(0.2, 0, 0, 1)`;
    setWidth(card, `${cardRect.width + delta}px`);

    keepInView(row, cardRect.right + delta - (rowRect.right - 24));
}

/**
 * In a wrapping grid a wider card would push the next ones to another line: the card keeps its place and its picture grows
 * over its neighbours instead, centred on it and kept inside the grid.
 */
function growOverGrid(s: Session) {
    const { card, scalable } = s;
    const imgRect = scalable.getBoundingClientRect();
    const grid = card.closest('.itemsContainer, .jbd-grid') ?? document.documentElement;
    const gridRect = grid.getBoundingClientRect();
    const target = expandedWidth(imgRect, Math.min(gridRect.width - 2 * GRID_MARGIN, window.innerWidth * 0.6));
    const centred = imgRect.left - (target - imgRect.width) / 2;
    const left = Math.max(gridRect.left + GRID_MARGIN, Math.min(centred, gridRect.right - GRID_MARGIN - target));
    const offset = left - imgRect.left;

    scalable.style.height = `${imgRect.height}px`;
    scalable.style.width = `${imgRect.width}px`;
    scalable.style.marginLeft = '0px';
    card.classList.add('jbHoverPreview-card', 'jbHoverPreview-floating');
    scalable.getBoundingClientRect(); // commit the start size before the transition
    scalable.style.transition = `width ${EXPAND_MS}ms cubic-bezier(0.2, 0, 0, 1), margin-left ${EXPAND_MS}ms cubic-bezier(0.2, 0, 0, 1)`;
    scalable.style.width = `${target}px`;
    scalable.style.marginLeft = `${offset}px`;
    s.grown = { width: imgRect.width, left: offset, right: target - imgRect.width + offset };

    // Discover: the button that opens the title covers the card; it covers the grown picture too
    const hit = card.querySelector<HTMLElement>('.jbd-card-hit');
    if (hit) {
        hit.style.left = `${offset}px`;
        hit.style.right = `${-s.grown.right}px`;
    }
}

function addMuteButton(s: Session) {
    if (s.muteBtn || !s.layer) return;
    const btn = el('button', 'jbHoverPreview-mute');
    btn.type = 'button';
    setMuteButton(btn, storedMuted());
    btn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        const muted = !storedMuted();
        storeMuted(muted);
        setMuteButton(btn, muted);
        if (s.video) s.video.muted = muted;
        if (s.iframe) youTubeCommand(s.iframe, muted ? 'mute' : 'unMute');
    });
    // inside the card's overlay when it has one, so it sits with the other buttons; on a Discover poster, over the
    // button that covers the whole card
    const overlay = s.scalable.querySelector<HTMLElement>('.cardOverlayContainer');
    if (overlay) {
        overlay.appendChild(btn);
    } else if (s.card.matches(DISCOVER_CARD)) {
        btn.classList.add('jbHoverPreview-mute-discover');
        // over a grown picture: its right corner, past the card's
        if (s.grown) btn.style.right = `calc(0.5em - ${s.grown.right}px)`;
        s.card.appendChild(btn);
    } else {
        s.layer.appendChild(btn);
    }
    s.muteBtn = btn;
}

function end(s: Session) {
    if (s.closed) return;
    s.closed = true;
    if (current === s) current = null;
    for (const t of s.timers) window.clearTimeout(t);
    if (s.onYouTubeMessage) window.removeEventListener('message', s.onYouTubeMessage);
    s.resizeObserver?.disconnect();
    s.hls?.destroy();
    if (s.video) {
        s.video.pause();
        s.video.removeAttribute('src');
        s.video.load();
    }
    if (s.playSessionId) {
        Promise.resolve(s.apiClient.stopActiveEncodings(s.playSessionId)).catch(() => undefined);
    }
    s.muteBtn?.remove();

    const { layer } = s;
    if (!s.opened) {
        layer?.remove();
        return;
    }
    layer?.classList.remove('jbHoverPreview-open', 'jbHoverPreview-playing');
    if (s.mode === 'row') {
        narrowInRow(s);
    } else if (s.mode === 'grid') {
        shrinkInGrid(s);
    } else {
        // the layer fades out, then goes
        window.setTimeout(() => layer?.remove(), EXPAND_MS + 20);
    }
}

function narrowInRow(s: Session) {
    const { card, scalable, layer } = s;
    card.classList.remove('jbHoverPreview-card');
    // back to the width the stylesheet gives it, measured without the inline width
    card.style.transition = 'none';
    const prev = card.style.getPropertyValue('width');
    card.style.removeProperty('width');
    const natural = card.getBoundingClientRect().width;
    setWidth(card, prev);
    card.getBoundingClientRect(); // commit the start width before the transition
    card.style.transition = `width ${EXPAND_MS}ms cubic-bezier(0.2, 0, 0, 1)`;
    setWidth(card, `${natural}px`);
    window.setTimeout(() => {
        if (current?.card === card) return; // hovered again meanwhile
        card.style.removeProperty('transition');
        card.style.removeProperty('width');
        scalable.style.removeProperty('height');
        layer?.remove();
    }, EXPAND_MS + 20);
}

function shrinkInGrid(s: Session) {
    const { card, scalable, layer, grown } = s;
    if (grown) {
        scalable.style.width = `${grown.width}px`;
        scalable.style.marginLeft = '0px';
    }
    const hit = card.querySelector<HTMLElement>('.jbd-card-hit');
    hit?.style.removeProperty('left');
    hit?.style.removeProperty('right');
    window.setTimeout(() => {
        if (current?.card === card) return; // hovered again meanwhile
        card.classList.remove('jbHoverPreview-card', 'jbHoverPreview-floating');
        for (const prop of [ 'transition', 'width', 'height', 'margin-left' ]) scalable.style.removeProperty(prop);
        layer?.remove();
    }, EXPAND_MS + 20);
}

function begin(card: HTMLElement) {
    const apiClient: ApiClient | undefined = card.dataset.serverid ?
        ServerConnections.getApiClient(card.dataset.serverid) :
        ServerConnections.currentApiClient();
    if (!apiClient) return;
    const mode = modeOf(card);
    const scalable = card.querySelector<HTMLElement>(mode === 'list' ? '.listItemImage' : '.cardScalable, .jbd-art');
    if (!scalable) return;
    const s: Session = { card, mode, scalable, apiClient, opened: false, closed: false, timers: [] };
    current = s;
    s.timers.push(window.setTimeout(() => {
        warm(s).then(() => {
            // the item came after the card widened: show its layer now
            if (s.opened && s.layer && !s.closed) {
                s.layer.classList.add('jbHoverPreview-open');
                addMuteButton(s);
                play(s);
            }
        }).catch(err => console.debug('[jb hover preview] no preview', err));
    }, WARM_DELAY_MS));
    s.timers.push(window.setTimeout(() => open(s), OPEN_DELAY_MS));
}

function onPointerOver(e: PointerEvent) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const card = previewCard(e.target);
    if (card && card === current?.card) return;
    if (current) end(current);
    if (card && canPreview()) begin(card);
}

function cancel() {
    if (current) end(current);
}

function onScroll() {
    if (Date.now() < ignoreScrollUntil) return;
    cancel();
}

export function enable() {
    if (enabled) return;
    enabled = true;
    document.addEventListener('pointerover', onPointerOver, { passive: true });
    // leaving the row entirely (pointerover never fires outside cards, e.g. onto the page edge)
    document.documentElement.addEventListener('pointerleave', cancel);
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('keydown', cancel, { passive: true });
    document.addEventListener('visibilitychange', cancel);
    window.addEventListener('blur', cancel);
    window.addEventListener('resize', cancel);
    window.addEventListener('popstate', cancel);
    document.addEventListener('viewbeforehide', cancel);

    // connections the first preview would otherwise open itself
    for (const href of [YOUTUBE_ORIGIN, 'https://i.ytimg.com', 'https://www.youtube.com']) {
        const link = document.createElement('link');
        link.rel = 'preconnect';
        link.href = href;
        link.crossOrigin = '';
        document.head.appendChild(link);
    }
    // hls.js is only needed for files the browser cannot read as they are; have it ready anyway
    window.setTimeout(() => {
        hlsModule ??= import('hls.js/dist/hls.js');
    }, 3000);
}
