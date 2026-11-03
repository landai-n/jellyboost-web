import Box from '@mui/material/Box';
import React, { type FC, type PropsWithChildren, useEffect, useRef, useState } from 'react';

/** Renders its children once it is near the viewport, so rows far down the page load only when needed. */
const LazyMount: FC<PropsWithChildren<{ minHeight?: string }>> = ({ minHeight = '18em', children }) => {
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
        <Box ref={ref} sx={visible ? undefined : { minHeight }}>
            {visible ? children : null}
        </Box>
    );
};

export default LazyMount;
