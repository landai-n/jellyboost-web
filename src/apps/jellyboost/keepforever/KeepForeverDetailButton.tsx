import classNames from 'classnames';
import React, { type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import { supportsKeepForever, useKeepForeverState, useRemoveKeepForever, useSetKeepForever } from 'jellyboost/prune/hooks';
import { keepForeverView } from 'jellyboost/prune/notices';

interface Props {
    item: { Id?: string | null, Type?: string | null }
}

/**
 * The infinity button of the details page, in the row of the play-state and favourite buttons. It looks and lights up like
 * the heart, and like it widens on hover to show its name. People who may not change it only get a quiet read-only icon when the title is kept; the button is gone when
 * pruning is off on the server or the title is not a movie, a series or a season.
 */
const KeepForeverDetailButton: FC<Props> = ({ item }) => {
    const { data } = useKeepForeverState(item.Id, item.Type);
    const set = useSetKeepForever();
    const remove = useRemoveKeepForever();
    const id = data?.itemId ?? item.Id ?? '';
    const kept = data?.kept === true;
    const busy = set.isPending || remove.isPending;

    const onClick = useCallback(() => {
        if (busy) return;
        if (kept) remove.mutate(id);
        else set.mutate(id);
    }, [ busy, kept, remove, set, id ]);

    if (!supportsKeepForever(item.Type)) return null;
    const view = keepForeverView(data);
    if (view === 'hidden') return null;

    const icon = classNames('material-icons', 'detailButton-icon', 'all_inclusive', { 'ratingbutton-icon-withrating': kept });

    if (view === 'label') {
        const text = globalize.translate(data?.inherited ? 'JellyboostKeptForeverWithSeries' : 'JellyboostKeptForever');
        return (
            <span className='detailButton detailButton-expandable jellyboost-keepforever-label' title={text} role='img' aria-label={text}>
                <span className='detailButton-content'>
                    <span className={icon} aria-hidden='true' />
                    <span className='detailButton-hoverLabel' aria-hidden='true'>{text}</span>
                </span>
            </span>
        );
    }

    const text = globalize.translate(kept ? 'JellyboostKeptForever' : 'JellyboostKeepForever');
    return (
        <button
            type='button'
            className='emby-button button-flat detailButton detailButton-expandable btnKeepForever'
            title={text}
            aria-label={text}
            aria-pressed={kept}
            disabled={busy}
            onClick={onClick}
        >
            <span className='detailButton-content'>
                <span className={icon} aria-hidden='true' />
                <span className='detailButton-hoverLabel' aria-hidden='true'>{globalize.translate('JellyboostKeepForever')}</span>
            </span>
        </button>
    );
};

export default KeepForeverDetailButton;
