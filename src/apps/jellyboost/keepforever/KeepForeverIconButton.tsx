import AllInclusive from '@mui/icons-material/AllInclusive';
import IconButton from '@mui/material/IconButton';
import classNames from 'classnames';
import React, { type FC, type MouseEvent, useCallback, useSyncExternalStore } from 'react';

import globalize from 'lib/globalize';

import { keepForeverStore } from 'jellyboost/prune/keepForever';
import { supportsKeepForever } from 'jellyboost/prune/keepForeverStore';
import { keepForeverView } from 'jellyboost/prune/notices';

import { toggleKeepForever } from './actions';
import './keepforever.scss';

interface KeepForeverIconButtonProps {
    className?: string
    itemId: string | null | undefined
    itemType: string | null | undefined
}

/**
 * The ∞ button of the React cards and list rows, next to the heart. Same behaviour as `emby-keepforeverbutton`: the state
 * comes from the shared store (one batched request for the page), nothing is drawn for items that cannot be kept, people
 * who may not change it only see a read-only mark on kept titles.
 */
const KeepForeverIconButton: FC<KeepForeverIconButtonProps> = ({ className, itemId, itemType }) => {
    const supported = !!itemId && supportsKeepForever(itemType);
    const id = itemId ?? '';
    const subscribeToItem = useCallback((listener: () => void) => (supported ? keepForeverStore.watch(id, listener) : () => undefined), [ supported, id ]);
    // re-render whenever any state changes; the button reads only its own title
    useSyncExternalStore(subscribeToItem, keepForeverStore.getVersion);

    const onClick = useCallback((e: MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        if (keepForeverView(keepForeverStore.reading(id)) === 'toggle') void toggleKeepForever(id);
    }, [ id ]);

    if (!supported) return null;
    const reading = keepForeverStore.reading(id);
    const view = keepForeverView(reading);
    if (view === 'hidden' || !reading) return null;

    const readOnly = view === 'label';
    let titleKey = reading.kept ? 'JellyboostKeptForever' : 'JellyboostKeepForever';
    if (readOnly && reading.inherited) titleKey = 'JellyboostKeptForeverWithSeries';
    const title = globalize.translate(titleKey);

    return (
        <IconButton
            data-action='none'
            title={title}
            aria-label={title}
            aria-pressed={readOnly ? undefined : reading.kept}
            aria-disabled={readOnly || undefined}
            className={classNames(className, 'jellyboost-keepforever-iconbutton', {
                'ratingbutton-withrating': reading.kept,
                'jellyboost-keepforever-readonly': readOnly
            })}
            size='small'
            onClick={onClick}
        >
            <AllInclusive className={classNames({ 'ratingbutton-icon-withrating': reading.kept })} />
        </IconButton>
    );
};

export default KeepForeverIconButton;
