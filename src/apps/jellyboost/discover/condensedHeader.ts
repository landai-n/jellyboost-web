import { type RefObject, useEffect } from 'react';

/** On `body` while the header is out of the way. */
export const CONDENSED_CLASS = 'dscv-condensed';
/** Phones only (below bp-medium): wider screens have room for the header and the chip band together. */
const PHONE_QUERY = '(max-width: 839px)';
/** Near the top, the header always shows. */
const TOP_ZONE = 60;
/** Scrolled less than this since the last decision: a jitter, not a direction. */
const MIN_DELTA = 8;

/** Down hides the header, up or the top of the page brings it back; null keeps things as they are. */
export function nextCondensed(y: number, lastY: number): boolean | null {
    if (y < TOP_ZONE) return false;
    if (y - lastY > MIN_DELTA) return true;
    if (lastY - y > MIN_DELTA) return false;
    return null;
}

/**
 * Phones: while scrolling down Discover, the header (and the home page's tab row) slides away and the
 * Discover bar sticks to the top edge; scrolling up brings the header back. Only while `root` is shown.
 */
export function useCondensedHeader(root: RefObject<HTMLElement | null>) {
    useEffect(() => {
        const phone = window.matchMedia(PHONE_QUERY);
        const body = document.body.classList;
        let lastY = 0;

        const positionOf = (target: EventTarget | null): number | null => {
            if (target === document) return document.scrollingElement?.scrollTop ?? window.scrollY;
            // the page's own scroller, not a row of posters scrolling sideways
            if (target instanceof Element && root.current && target.contains(root.current)) return target.scrollTop;
            return null;
        };

        const onScroll = (e: Event) => {
            const y = positionOf(e.target);
            if (y === null) return;
            if (!phone.matches) {
                body.remove(CONDENSED_CLASS);
                lastY = y;
                return;
            }

            const next = nextCondensed(y, lastY);
            if (next === null) return;
            body.toggle(CONDENSED_CLASS, next);
            lastY = y;
        };

        document.addEventListener('scroll', onScroll, { passive: true, capture: true });
        return () => {
            document.removeEventListener('scroll', onScroll, { capture: true });
            body.remove(CONDENSED_CLASS);
        };
    }, [ root ]);
}
