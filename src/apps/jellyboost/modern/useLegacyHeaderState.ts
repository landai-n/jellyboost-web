import { useEffect, useState } from 'react';

interface LegacyHeaderState {
    /** The screen title libraryMenu set (from a legacy controller or a React page's data-title). */
    title: string
    /** The title is the default logo: Home and Discover show the Jellyboost mark instead of a name. */
    hasDefaultLogo: boolean
    /** libraryMenu shows Back: the page allows it and there is somewhere to go back to. */
    isBackVisible: boolean
}

const readState = (header: Element | null): LegacyHeaderState => {
    const title = header?.querySelector('.pageTitle');
    const back = header?.querySelector('.headerBackButton');
    return {
        title: title?.textContent ?? '',
        hasDefaultLogo: Boolean(title?.classList.contains('pageTitleWithDefaultLogo')),
        isBackVisible: Boolean(back && !back.classList.contains('hide'))
    };
};

const isSame = (a: LegacyHeaderState, b: LegacyHeaderState) => (
    a.title === b.title && a.hasDefaultLogo === b.hasDefaultLogo && a.isBackVisible === b.isBackVisible
);

/**
 * The screen title and Back state that libraryMenu keeps in web's legacy header. The modern layout hides that
 * header but every page, legacy or React, still reports to it on pageshow; the Jellyboost top bar draws the
 * same state with its own controls.
 */
export function useLegacyHeaderState() {
    const [ state, setState ] = useState<LegacyHeaderState>(() => readState(document.querySelector('.skinHeader')));

    useEffect(() => {
        const header = document.querySelector('.skinHeader');
        if (!header) return;

        const update = () => setState(prev => {
            const next = readState(header);
            return isSame(prev, next) ? prev : next;
        });

        update();
        const observer = new MutationObserver(update);
        observer.observe(header, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [ 'class' ] });
        return () => observer.disconnect();
    }, []);

    return state;
}
