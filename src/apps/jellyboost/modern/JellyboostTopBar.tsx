import React, { type FC, useEffect, useRef } from 'react';

import RemotePlayButton from 'apps/modern/components/AppToolbar/RemotePlayButton';
import SyncPlayButton from 'apps/modern/components/AppToolbar/SyncPlayButton';
import { JellyboostCapsule } from 'apps/jellyboost/nav/JellyboostNav';
import { appRouter } from 'components/router/appRouter';
import UserMenuButton from 'components/toolbar/UserMenuButton';
import globalize from 'lib/globalize';

import { useLegacyHeaderState } from './useLegacyHeaderState';

import './modern.scss';

/**
 * The screen's own tabs (Home | Favourites, a library's views on legacy screens): web's tab strip, which
 * mainTabsManager fills in the legacy header, shown under the top bar. The strip moves here while the top bar
 * is mounted and goes back when it unmounts; mainTabsManager keeps working on the same element.
 */
function useLegacyTabs() {
    const host = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const header = document.querySelector('.skinHeader');
        const target = host.current;
        if (!header || !target) return;

        // libraryMenu builds the header after the first render, and rebuilds it on some events
        const adopt = () => {
            const tabs = header.querySelector(':scope > .headerTabs');
            if (!tabs) return;
            for (const old of target.querySelectorAll('.headerTabs')) old.remove();
            target.appendChild(tabs);
        };

        adopt();
        const observer = new MutationObserver(adopt);
        observer.observe(header, { childList: true });
        return () => {
            observer.disconnect();
            const tabs = target.querySelector('.headerTabs');
            if (tabs) header.appendChild(tabs);
        };
    }, []);

    return host;
}

const onBackClick = () => {
    appRouter.back().catch(err => console.error('[JellyboostTopBar] error going back', err));
};

/**
 * GlassTopNav for the modern layout (Jellyboost Design System, navigation chrome): a 64px row that paints only a
 * scrim and floats over the content. Leading: Back, the screen title and, on landscape tablets, the tab capsule.
 * Trailing: the screen actions in the app's order (Cast, SyncPlay) and the account menu as the overflow. The
 * destinations are JellyboostNav's, so web's library buttons, search button and drawer are not drawn.
 */
const JellyboostTopBar: FC<{ isPublicPath: boolean }> = ({ isPublicPath }) => {
    const { title, hasDefaultLogo, isBackVisible } = useLegacyHeaderState();
    const tabsHost = useLegacyTabs();

    return (
        <>
            <div className='jbTopBar'>
                <div className='jbTopBar-start'>
                    {isBackVisible && (
                        <button
                            type='button'
                            className='jbGlassButton jbTopBar-back'
                            title={globalize.translate('ButtonBack')}
                            aria-label={globalize.translate('ButtonBack')}
                            onClick={onBackClick}
                        >
                            <span className='material-icons arrow_back' aria-hidden='true' />
                        </button>
                    )}
                    {hasDefaultLogo ? (
                        <span className='jbTopBar-logo pageTitleWithDefaultLogo' aria-label='Jellyboost' />
                    ) : (
                        title && <h1 className='jbTopBar-title'>{title}</h1>
                    )}
                    {!isPublicPath && <JellyboostCapsule />}
                </div>

                {!isPublicPath && (
                    <div className='jbTopBar-end'>
                        <RemotePlayButton />
                        <SyncPlayButton />
                        <a
                            href='#/home'
                            className='jbGlassButton jbTopBar-home'
                            title={globalize.translate('Home')}
                            aria-label={globalize.translate('Home')}
                        >
                            <span className='material-icons home' aria-hidden='true' />
                        </a>
                        <span className='jbTopBar-account'>
                            <UserMenuButton />
                        </span>
                    </div>
                )}
            </div>
            <div ref={tabsHost} className='jbTabsHost' />
        </>
    );
};

export default JellyboostTopBar;
