import { type RefObject, useEffect } from 'react';

const isTyping = (target: EventTarget | null) =>
    target instanceof HTMLElement
    && (target.isContentEditable || [ 'INPUT', 'TEXTAREA', 'SELECT' ].includes(target.tagName));

/** `/`, Ctrl K or ⌘ K focuses the search field while it is on screen; Esc clears it, then leaves it. */
export function useSearchShortcut(input: RefObject<HTMLInputElement>) {
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const field = input.current;
            if (!field?.offsetParent) return;

            const isCombo = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
            if (isCombo || (e.key === '/' && !isTyping(e.target))) {
                e.preventDefault();
                field.focus();
                field.select();
            } else if (e.key === 'Escape' && e.target === field) {
                if (field.value) {
                    field.value = '';
                } else {
                    field.blur();
                }
            }
        };

        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [ input ]);
}

export const isApplePlatform = () => /Mac|iPhone|iPad/.test(navigator.userAgent);
