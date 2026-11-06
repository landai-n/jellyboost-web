import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router-dom';

/**
 * Jellyboost routes, registered by one line in each of the upstream route tables.
 * The pages are loaded on demand, like jellyfin-web's own `AsyncRoute`s.
 */
const lazyPage = (load: () => Promise<{ default: ComponentType }>): RouteObject['lazy'] => async () => {
    const { default: Component } = await load();
    return { Component };
};

/** Stable app, signed-in users: `#/discover`. */
export const JELLYBOOST_USER_ROUTES: RouteObject[] = [
    { path: 'discover', lazy: lazyPage(() => import('./discover/DiscoverPage')) }
];

/** Dashboard app, admins: `#/dashboard/jellyboost/discover`. */
export const JELLYBOOST_DASHBOARD_ROUTES: RouteObject[] = [
    { path: 'jellyboost/discover', lazy: lazyPage(() => import('./dashboard/DiscoverSettingsPage')) },
    { path: 'jellyboost/grab', lazy: lazyPage(() => import('./dashboard/GrabPage')) },
    { path: 'jellyboost/grab/settings', lazy: lazyPage(() => import('./dashboard/GrabSettingsPage')) },
    { path: 'jellyboost/archive', lazy: lazyPage(() => import('./dashboard/ArchivePage')) },
    { path: 'jellyboost/prune', lazy: lazyPage(() => import('./dashboard/PrunePage')) },
    { path: 'jellyboost/languages', lazy: lazyPage(() => import('./dashboard/LanguagesPage')) }
];
