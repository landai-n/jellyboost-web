import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import React, { type FC, type PropsWithChildren, useCallback, useEffect, useRef, useState } from 'react';

import globalize from 'lib/globalize';

interface RowProps {
    title: string
    /** After the title, muted: "Week of November 1". */
    note?: string
    /** The See-all page. */
    url?: string
}

/** How far each arrow scrolls: most of the visible width, so a card stays in view for context. */
const PAGE = 0.85;

/**
 * A titled row of cards (Jellyboost Design System, DiscoverSection): the section head with See all at
 * its end, then the cards, scrolling sideways. With a pointer, arrows sit on the row's edges while it
 * is hovered, each hidden at its end of the row; the wheel and the trackpad scroll it too.
 */
const Row: FC<PropsWithChildren<RowProps>> = ({ title, note, url, children }) => {
    const track = useRef<HTMLDivElement>(null);
    const [ ends, setEnds ] = useState({ start: true, end: true });

    const measure = useCallback(() => {
        const el = track.current;
        if (!el) return;
        setEnds({ start: el.scrollLeft <= 1, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 });
    }, []);

    useEffect(() => {
        const el = track.current;
        if (!el) return;
        measure();

        // a vertical wheel scrolls the row while it can move that way, then gives the page its scroll back
        const onWheel = (e: WheelEvent) => {
            if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
            const max = el.scrollWidth - el.clientWidth;
            if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)) return;
            e.preventDefault();
            el.scrollLeft += e.deltaY;
        };
        el.addEventListener('wheel', onWheel, { passive: false });

        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
        observer?.observe(el);
        return () => {
            el.removeEventListener('wheel', onWheel);
            observer?.disconnect();
        };
    }, [ measure ]);

    // new cards (a live row growing) can move the end
    useEffect(measure, [ children, measure ]);

    const scroll = useCallback((direction: 1 | -1) => {
        const el = track.current;
        if (el) el.scrollBy({ left: direction * el.clientWidth * PAGE, behavior: 'smooth' });
    }, []);
    const back = useCallback(() => scroll(-1), [ scroll ]);
    const forward = useCallback(() => scroll(1), [ scroll ]);

    return (
        <section className='jbd-section'>
            <div className='jbd-section-head'>
                <h2 className='jbd-section-title'>
                    {title}
                    {note && <span className='jbd-section-note'>{note}</span>}
                </h2>
                {url && <a className='jbd-see-all' href={url}>{globalize.translate('JellyboostSeeAll')}</a>}
            </div>
            <div className='jbd-row-wrap'>
                <div ref={track} className='jbd-row' onScroll={measure}>
                    {children}
                </div>
                {!ends.start && (
                    <button type='button' className='jbd-row-arrow prev' tabIndex={-1} aria-label={globalize.translate('JellyboostScrollBack')} onClick={back}>
                        <ChevronLeft aria-hidden='true' />
                    </button>
                )}
                {!ends.end && (
                    <button type='button' className='jbd-row-arrow next' tabIndex={-1} aria-label={globalize.translate('JellyboostScrollForward')} onClick={forward}>
                        <ChevronRight aria-hidden='true' />
                    </button>
                )}
            </div>
        </section>
    );
};

export default Row;
