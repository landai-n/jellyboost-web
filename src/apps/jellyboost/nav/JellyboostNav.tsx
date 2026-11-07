import React, { type FC, type FormEvent, type MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

type Destination = 'home' | 'libraries' | 'search' | 'discover' | 'settings' | undefined;

/** The library a route belongs to, from its `topParentId` (or `parentId`) query parameter. */
const libraryOf = (search: string) => (
    /[?&](?:topParentId|parentId)=([^&]+)/i.exec(search)?.[1]
);

function currentDestination(pathname: string, libraryId: string | undefined, libraries: NavLibrary[]): Destination {
    if (pathname === '/' || pathname.startsWith('/home')) return 'home';
    if (pathname.startsWith('/search')) return 'search';
    if (pathname.startsWith('/discover')) return 'discover';
    if (pathname.startsWith('/mypreferences') || pathname.startsWith('/userprofile')) return 'settings';
    if (libraryId && libraries.some(l => l.id === libraryId)) return 'libraries';
    return undefined;
}

const Icon: FC<{ name: string }> = ({ name }) => (
    <span className={`material-icons ${name}`} aria-hidden='true' />
);

/** The slot JellyboostNav renders into inside web's header row, once libraryMenu has built it. */
function useHeaderSlot() {
    const [ slot, setSlot ] = useState<HTMLElement | null>(null);

    useEffect(() => {
        const header = document.querySelector('.skinHeader');
        if (!header) return;

        const attach = () => {
            const left = header.querySelector('.headerLeft');
            if (!left) return false;
            let el = left.querySelector<HTMLElement>(':scope > .jbHeaderSlot');
            if (!el) {
                el = document.createElement('div');
                el.className = 'jbHeaderSlot';
                left.appendChild(el);
            }
            setSlot(el);
            return true;
        };

        if (attach()) return;
        const observer = new MutationObserver(() => {
            if (attach()) observer.disconnect();
        });
        observer.observe(header, { childList: true, subtree: true });
        return () => observer.disconnect();
    }, []);

    return slot;
}

/**
 * The app's primary destinations, in the layout the window width calls for (Jellyboost Design System,
 * navigation chrome): a floating pill at the bottom on phones, a tab capsule in the header row on
 * landscape tablets, and from 1200px the persistent sidebar with the search field in the top bar.
 * One element tree; nav.scss picks which part shows. Mounted once, from AppHeader.
 */
const JellyboostNav: FC = () => {
    const { user, __legacyApiClient__: apiClient } = useApi();
    const { pathname, search } = useLocation();
    const libraries = useLibraries();
    const { data: systemInfo } = useSystemInfo();
    const slot = useHeaderSlot();
    const searchInput = useRef<HTMLInputElement>(null);
    useSearchShortcut(searchInput);

    const isHidden = !user || HIDDEN_PATHS.some(p => pathname.startsWith(p));
    const libraryId = libraryOf(search);
    const current = currentDestination(pathname, libraryId, libraries);

    useEffect(() => {
        document.documentElement.classList.toggle('jbNav', !isHidden);
        return () => document.documentElement.classList.remove('jbNav');
    }, [ isHidden ]);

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

    const onSearch = useCallback((e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const query = searchInput.current?.value.trim() ?? '';
        void appRouter.show(query ? `/search?query=${encodeURIComponent(query)}` : '/search');
    }, []);

    const avatarUrl = useMemo(() => (
        user?.Id && user.PrimaryImageTag && apiClient ?
            apiClient.getUserImageUrl(user.Id, { type: 'Primary', tag: user.PrimaryImageTag, height: 72 }) :
            undefined
    ), [ apiClient, user ]);

    if (isHidden) return null;

    const primary = [
        { id: 'home', href: '#/home', icon: 'home', label: globalize.translate('Home') },
        { id: 'libraries', href: '#', icon: 'video_library', label: globalize.translate('HeaderLibraries'), onClick: openLibraries },
        { id: 'search', href: '#/search', icon: 'search', label: globalize.translate('Search') },
        { id: 'discover', href: '#/discover', icon: 'explore', label: globalize.translate('JellyboostDiscover') }
    ];

    const tabs = (variant: 'pill' | 'capsule') => primary.map(d => (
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

    const kbd = isApplePlatform() ? '⌘ K' : 'Ctrl K';
    const serverName = systemInfo?.ServerName;

    return (
        <>
            {/* Phone: floating glass pill, clear of the screen edges */}
            <nav className='jbNav-pill' aria-label={globalize.translate('JellyboostNavLabel')}>
                {tabs('pill')}
            </nav>

            {/* Desktop: the persistent sidebar */}
            <nav className='jbNav-sidebar' aria-label={globalize.translate('JellyboostNavLabel')}>
                <a className='jbNav-brand' href='#/home'>
                    <span className='jbNav-mark' aria-hidden='true' />
                    <span>Jellyboost</span>
                </a>
                <div className='jbNav-group'>
                    {primary.filter(d => d.id !== 'libraries').map(d => (
                        <a
                            key={d.id}
                            href={d.href}
                            className={`jbNav-sideItem${current === d.id ? ' selected' : ''}`}
                            aria-current={current === d.id ? 'page' : undefined}
                        >
                            <Icon name={d.icon} />
                            <span>{d.label}</span>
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

            {slot && createPortal(
                <>
                    {/* Landscape tablet: the tab capsule in the header row */}
                    <nav className='jbNav-capsule' aria-label={globalize.translate('JellyboostNavLabel')}>
                        {tabs('capsule')}
                    </nav>

                    {/* Desktop: the search field leads the top bar, except on Search, whose own field has the live results */}
                    {current !== 'search' && <form className='jbNav-search' role='search' onSubmit={onSearch}>
                        <Icon name='search' />
                        <input
                            ref={searchInput}
                            type='search'
                            placeholder={globalize.translate('Search')}
                            aria-label={globalize.translate('Search')}
                            aria-keyshortcuts={isApplePlatform() ? 'Meta+K /' : 'Control+K /'}
                        />
                        <kbd className='jbNav-kbd'>{kbd}</kbd>
                    </form>}
                </>,
                slot
            )}
        </>
    );
};

export default JellyboostNav;
