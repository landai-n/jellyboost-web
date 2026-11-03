import React, { type FC, useCallback, useState } from 'react';

import { defaultViewState, type ViewState } from 'jellyboost/discover/catalogState';

import { renderInLegacyView } from '../renderReact';
import DiscoverView from './DiscoverView';
import { lastMediaType } from './typePreference';

// the tab is unmounted when another one is selected (its live feed stops with it); the screen
// the user was on comes back
let lastState: ViewState | undefined;

const DiscoverTabView: FC = () => {
    const [ state, setState ] = useState<ViewState>(() => lastState ?? defaultViewState(lastMediaType()));
    const onChange = useCallback((next: ViewState) => {
        lastState = next;
        setState(next);
    }, []);

    return <DiscoverView state={state} onChange={onChange} />;
};

/**
 * The third tab of the home page (next to Home and Favorites). It follows the contract of jellyfin-web's
 * tab controllers (`TabbedView`): `onResume` when the tab is selected, `onPause` when another one is.
 */
export default class DiscoverTabController {
    private unmount: (() => void) | null = null;
    private host: HTMLElement | null = null;
    refreshed = false;

    constructor(private view: HTMLElement) {}

    onResume() {
        if (this.unmount) return;
        // a fresh element per mount: the previous root unmounts asynchronously
        this.host = document.createElement('div');
        this.view.appendChild(this.host);
        this.unmount = renderInLegacyView(DiscoverTabView, {}, this.host);
    }

    onPause() {
        this.unmount?.();
        this.unmount = null;
        this.host?.remove();
        this.host = null;
    }

    destroy() {
        this.onPause();
    }
}
