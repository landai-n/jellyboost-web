import { useEffect } from 'react';

import { appRouter } from 'components/router/appRouter';

const isTyping = (target: EventTarget | null) =>
    target instanceof HTMLElement
    && (target.isContentEditable || [ 'INPUT', 'TEXTAREA', 'SELECT' ].includes(target.tagName));

/**
 * `/`, Ctrl K or ⌘ K goes to Search with its field focused: the Search page's own field, the one search
 * field in the app. Already on Search, it just takes the focus back.
 */
export function useSearchShortcut(isOnSearch: boolean) {
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const isCombo = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k';
            if (!isCombo && (e.key !== '/' || isTyping(e.target))) return;

            e.preventDefault();
            const field = document.querySelector<HTMLInputElement>('#searchPage:not(.hide) #searchTextInput');
            if (isOnSearch && field) {
                field.focus();
                field.select();
            } else {
                // the Search page focuses its field when it opens
                void appRouter.show('/search');
            }
        };

        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [ isOnSearch ]);
}

export const isApplePlatform = () => /Mac|iPhone|iPad/.test(navigator.userAgent);
