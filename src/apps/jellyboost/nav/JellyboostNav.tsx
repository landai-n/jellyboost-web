import React, { type FC, type MouseEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';

import { show as showActionSheet } from 'components/actionSheet/actionSheet';
import { appRouter } from 'components/router/appRouter';
import { useApi } from 'hooks/useApi';
import { useSystemInfo } from 'hooks/useSystemInfo';
import globalize from 'lib/globalize';

import { type NavLibrary, useLibraries } from './useLibraries';
import { isApplePlatform, useSearchShortcut } from './useSearchShortcut';

import './nav.scss';

/** Screens that draw no navigation: the player is immersive, the rest come before signing in. */
const HIDDEN_PATHS = [
    '/video', '/login', '/selectserver', '/addserver', '/forgotpassword', '/forgotpasswordpin', '/wizard', '/connectlogin'
];

type Destination = 'home' | 'libraries' | 'discover' | 'search' | 'settings' | undefined;

/** The library a route belongs to, from its `topParentId` (or `parentId`) query parameter. */
const libraryOf = (search: string) => (
    /[?&](?:topParentId|parentId)=([^&]+)/i.exec(search)?.[1]
);

function currentDestination(pathname: string, libraryId: string | undefined, libraries: NavLibrary[]): Destination {
    if (pathname === '/' || pathname.startsWith('/home')) return 'home';
    if (pathname.startsWith('/discover')) return 'discover';
    if (pathname.startsWith('/search')) return 'search';
    if (pathname.startsWith('/mypreferences') || pathname.startsWith('/userprofile')) return 'settings';
    if (libraryId && libraries.some(l => l.id === libraryId)) return 'libraries';
    return undefined;
}

const Icon: FC<{ name: string }> = ({ name }) => (
    <span className={`material-icons ${name}`} aria-hidden='true' />
);

/**
 * The element JellyboostNav renders its header part into. The component owns it, so React never works
 * on nodes of web's header; it is (re)attached to web's header row whenever libraryMenu builds or
 * rebuilds that row.
 */
function useHeaderSlot(isEnabled: boolean) {
    const [ slot ] = useState(() => {
        const el = document.createElement('div');
        el.className = 'jbHeaderSlot';
        return el;
    });

    useEffect(() => {
        const header = isEnabled ? document.querySelector('.skinHeader') : null;
        if (!header) return;

        const attach = () => {
            const left = header.querySelector('.headerLeft');
            if (left && !left.contains(slot)) left.appendChild(slot);
        };

        attach();
        const observer = new MutationObserver(attach);
        observer.observe(header, { childList: true, subtree: true });
        return () => {
            observer.disconnect();
            slot.remove();
        };
    }, [ isEnabled, slot ]);

    return isEnabled ? slot : null;
}

interface NavModel {
    isHidden: boolean
    current: Destination
    libraryId: string | undefined
    libraries: NavLibrary[]
    primary: { id: string, href: string, icon: string, label: string, onClick?: (e: MouseEvent<HTMLElement>) => void }[]
}

/** Where the navigation stands: the destinations, the current one, and whether this screen draws any. */
function useNavModel(): NavModel {
    const { user } = useApi();
    const { pathname, search } = useLocation();
    const libraries = useLibraries();

    const isHidden = !user || HIDDEN_PATHS.some(p => pathname.startsWith(p));
    const libraryId = libraryOf(search);
    const current = currentDestination(pathname, libraryId, libraries);

    const openLibraries = useCallback((e: MouseEvent<HTMLElement>) => {
        e.preventDefault();
        showActionSheet({
            items: libraries.map(l => ({ id: l.id, name: l.name, icon: l.icon, selected: l.id === libraryId })),
            positionTo: e.currentTarget
        }).then(id => {
            const library = libraries.find(l => l.id === id);
            if (library) void appRouter.show(library.href);
        }).catch(() => { /* dismissed */ });
    }, [ libraries, libraryId ]);

    const primary = useMemo(() => [
        { id: 'home', href: '#/home', icon: 'home', label: globalize.translate('Home') },
        { id: 'libraries', href: '#', icon: 'video_library', label: globalize.translate('HeaderLibraries'), onClick: openLibraries },
        // Discover takes the slot Downloads holds on Android: the web has no offline storage
        { id: 'discover', href: '#/discover', icon: 'explore', label: globalize.translate('JellyboostDiscover') },
        { id: 'search', href: '#/search', icon: 'search', label: globalize.translate('Search') }
    ], [ openLibraries ]);

    return { isHidden, current, libraryId, libraries, primary };
}

const renderTabs = ({ primary, current }: NavModel, variant: 'pill' | 'capsule') => primary.map(d => (
    <a
        key={d.id}
        href={d.href}
        className={`jbNav-${variant}Item${current === d.id ? ' selected' : ''}`}
        aria-current={current === d.id ? 'page' : undefined}
        onClick={d.onClick}
    >
        <Icon name={d.icon} />
        <span>{d.label}</span>
    </a>
));

/** The landscape-tablet tab capsule, for a header that draws it in place (the modern layout's top bar). */
export const JellyboostCapsule: FC = () => {
    const model = useNavModel();
    if (model.isHidden) return null;

    return (
        <nav className='jbNav-capsule' aria-label={globalize.translate('JellyboostNavLabel')}>
            {renderTabs(model, 'capsule')}
        </nav>
    );
};

interface JellyboostNavProps {
    /** Draw the tab capsule into web's legacy header row. The modern layout's top bar draws its own. */
    capsuleInHeader?: boolean
}

/**
 * The app's primary destinations, in the layout the window width calls for (Jellyboost Design System,
 * navigation chrome): a floating pill at the bottom on phones, a tab capsule in the header row on
 * landscape tablets, and from 1200px the persistent sidebar. Each destination has one control: the
 * header keeps only Back, the title and screen actions (nav.scss), and Search keeps the one search field.
 * One element tree; nav.scss picks which part shows. Mounted once, from AppHeader or the modern layout.
 */
const JellyboostNav: FC<JellyboostNavProps> = ({ capsuleInHeader = true }) => {
    const { user, __legacyApiClient__: apiClient } = useApi();
    const { data: systemInfo } = useSystemInfo();
    const slot = useHeaderSlot(capsuleInHeader);
    const model = useNavModel();
    const { isHidden, current, libraryId, libraries, primary } = model;
    useSearchShortcut(current === 'search');

    useEffect(() => {
        document.documentElement.classList.toggle('jbNav', !isHidden);
        return () => document.documentElement.classList.remove('jbNav');
    }, [ isHidden ]);

    const avatarUrl = useMemo(() => (
        user?.Id && user.PrimaryImageTag && apiClient ?
            apiClient.getUserImageUrl(user.Id, { type: 'Primary', tag: user.PrimaryImageTag, height: 72 }) :
            undefined
    ), [ apiClient, user ]);

    if (isHidden) return null;

    const kbd = isApplePlatform() ? '⌘ K' : 'Ctrl K';
    const keyShortcuts = isApplePlatform() ? 'Meta+K /' : 'Control+K /';
    const serverName = systemInfo?.ServerName;

    return (
        <>
            {/* Phone: floating glass pill, clear of the screen edges */}
            <nav className='jbNav-pill' aria-label={globalize.translate('JellyboostNavLabel')}>
                {renderTabs(model, 'pill')}
            </nav>

            {/* Desktop: the persistent sidebar */}
            <nav className='jbNav-sidebar' aria-label={globalize.translate('JellyboostNavLabel')}>
                <a className='jbNav-brand' href='#/home' aria-label='Jellyboost' />
                <div className='jbNav-group'>
                    {primary.filter(d => d.id !== 'libraries').map(d => (
                        <a
                            key={d.id}
                            href={d.href}
                            className={`jbNav-sideItem${current === d.id ? ' selected' : ''}`}
                            aria-current={current === d.id ? 'page' : undefined}
                            aria-keyshortcuts={d.id === 'search' ? keyShortcuts : undefined}
                        >
                            <Icon name={d.icon} />
                            <span className='jbNav-name'>{d.label}</span>
                            {d.id === 'search' && <kbd className='jbNav-kbd'>{kbd}</kbd>}
                        </a>
                    ))}
                </div>
                {libraries.length > 0 && (
                    <div className='jbNav-group'>
                        <div className='jbNav-label'>{globalize.translate('HeaderLibraries')}</div>
                        {libraries.map(l => (
                            <a
                                key={l.id}
                                href={l.href}
                                className={`jbNav-sideItem${l.id === libraryId ? ' selected' : ''}`}
                                aria-current={l.id === libraryId ? 'page' : undefined}
                            >
                                <Icon name={l.icon} />
                                <span className='jbNav-name'>{l.name}</span>
                                {l.count !== undefined && (
                                    <span className='jbNav-count'>{l.count.toLocaleString(globalize.getCurrentLocale())}</span>
                                )}
                            </a>
                        ))}
                    </div>
                )}
                <div className={`jbNav-account${current === 'settings' ? ' selected' : ''}`}>
                    <span
                        className='jbNav-avatar'
                        style={avatarUrl ? { backgroundImage: `url("${avatarUrl}")` } : undefined}
                        aria-hidden='true'
                    >
                        {!avatarUrl && user?.Name?.charAt(0).toUpperCase()}
                    </span>
                    <div className='jbNav-who'>
                        <div className='jbNav-userName'>{user?.Name}</div>
                        {serverName && <div className='jbNav-serverName'>{serverName}</div>}
                    </div>
                    <a
                        className='jbNav-settings'
                        href='#/mypreferencesmenu'
                        aria-label={globalize.translate('Settings')}
                        title={globalize.translate('Settings')}
                    >
                        <Icon name='settings' />
                    </a>
                </div>
            </nav>

            {/* Landscape tablet: the tab capsule in the header row */}
            {slot && createPortal(
                <nav className='jbNav-capsule' aria-label={globalize.translate('JellyboostNavLabel')}>
                    {renderTabs(model, 'capsule')}
                </nav>,
                slot
            )}
        </>
    );
};

export default JellyboostNav;
