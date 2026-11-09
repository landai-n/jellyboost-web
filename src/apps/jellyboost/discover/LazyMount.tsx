import Box from '@mui/material/Box';
import React, { type FC, type PropsWithChildren, type ReactNode, useEffect, useRef, useState } from 'react';

/**
 * Renders its children once it is near the viewport, so rows far down the page load only when needed. Until then it shows
 * `placeholder` (as tall as the content will be, so nothing moves), else an empty block of `minHeight`.
 */
const LazyMount: FC<PropsWithChildren<{ minHeight?: string, placeholder?: ReactNode }>> = ({ minHeight = '18em', placeholder, children }) => {
    const ref = useRef<HTMLDivElement>(null);
    const [ visible, setVisible ] = useState(typeof IntersectionObserver === 'undefined');

    useEffect(() => {
        const el = ref.current;
        if (visible || !el) return;

        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                observer.disconnect();
                setVisible(true);
            }
        }, { rootMargin: '600px 0px' });
        observer.observe(el);
        return () => observer.disconnect();
    }, [ visible ]);

    return (
        <Box ref={ref} sx={visible || placeholder ? undefined : { minHeight }}>
            {visible ? children : placeholder}
        </Box>
    );
};

export default LazyMount;
