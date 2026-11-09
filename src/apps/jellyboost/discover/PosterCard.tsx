import InfoOutlined from '@mui/icons-material/InfoOutlined';
import LibraryAddCheck from '@mui/icons-material/LibraryAddCheck';
import MoreVert from '@mui/icons-material/MoreVert';
import OpenInNew from '@mui/icons-material/OpenInNew';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Schedule from '@mui/icons-material/Schedule';
import Warning from '@mui/icons-material/Warning';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import classNames from 'classnames';
import React, { type FC, type MouseEvent, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { downloadStatusLabel, isWaitingDownload, requestLabel } from 'jellyboost/discover/format';
import { discoverPoster } from 'jellyboost/discover/client';
import { type Badge, formatPercent, resolveBadge } from 'jellyboost/discover/status';
import type { DiscoverItem } from 'jellyboost/discover/types';
import { uiLocale } from 'jellyboost/locale';

import { playOnJellyfin } from './play';

/** "Downloading · 42%", "Queued": a download's state as a card's subtitle or a badge's label. */
const downloadLabel = (item: DiscoverItem) => {
    const status = item.download?.status ?? 'downloading';
    const label = downloadStatusLabel(status);
    return isWaitingDownload(status) ? label : `${label} · ${formatPercent(item.download?.progress ?? 0, uiLocale())}`;
};

/** One fact under the title: the download or request state, the title a recommendation comes from, or "2024 · Movie". */
const subtitle = (item: DiscoverItem): string => {
    if (item.download) return downloadLabel(item);
    if (item.request) return requestLabel(item.request);
    if (item.because) {
        return globalize.translate(item.becauseFavorite ? 'JellyboostBecauseFavorite' : 'JellyboostBecause', item.because);
    }

    return [
        item.year ? String(item.year) : null,
        globalize.translate(item.mediaType === 'tv' ? 'JellyboostTv' : 'JellyboostMovie')
    ].filter(Boolean).join(' · ');
};

/** The corner badge: one per card, told apart by its glyph. Artwork keeps the dark-theme values in both themes. */
const StatusBadge: FC<{ badge: Badge, item: DiscoverItem }> = ({ badge, item }) => {
    if (badge.kind === 'downloading') {
        const waiting = isWaitingDownload(item.download?.status ?? '');
        return (
            <span className={classNames('jbd-status', { paused: waiting })} role='img' aria-label={downloadLabel(item)}>
                <span className='jbd-ring' style={{ '--pct': `${((badge.progress ?? 0) * 100).toFixed(1)}%` } as React.CSSProperties} />
            </span>
        );
    }

    if (badge.kind === 'stalled') {
        return (
            <span className='jbd-status failed' role='img' aria-label={downloadLabel(item)}>
                <Warning aria-hidden='true' />
            </span>
        );
    }

    const label = globalize.translate({
        available: 'JellyboostAvailable',
        partial: 'JellyboostPartial',
        requested: 'JellyboostRequested'
    }[badge.kind]);
    const Glyph = badge.kind === 'requested' ? Schedule : LibraryAddCheck;

    return (
        <span className={`jbd-status ${badge.kind}`} role='img' aria-label={label}>
            <Glyph aria-hidden='true' />
        </span>
    );
};

interface PosterCardProps {
    item: DiscoverItem
    /** Recommendations of the library already say they are in it: no badge for that. */
    hideAvailable?: boolean
    onOpen: (item: DiscoverItem) => void
}

/**
 * A Discover poster (Jellyboost Design System, DiscoverCard): the standard poster card, with the
 * library state as one corner badge and the Top 10 rank top-left. The whole card opens the title dialog;
 * with a pointer, a title in the library also shows the play disc, and the overflow button or a right-click
 * opens the card's menu.
 */
const PosterCard: FC<PosterCardProps> = ({ item, hideAvailable = false, onOpen }) => {
    const [ menu, setMenu ] = useState<{ anchor: HTMLElement | null, x?: number, y?: number } | null>(null);
    const imgUrl = discoverPoster(item);
    const badge = resolveBadge(item.status, item.download, hideAvailable || (!!item.because && !!item.jellyfinId));
    const inLibrary = !!item.jellyfinId;

    const open = useCallback(() => onOpen(item), [ item, onOpen ]);
    const play = useCallback((e: MouseEvent) => {
        e.stopPropagation();
        setMenu(null);
        playOnJellyfin(item);
    }, [ item ]);
    const openMenu = useCallback((e: MouseEvent<HTMLElement>) => {
        e.stopPropagation();
        setMenu({ anchor: e.currentTarget });
    }, []);
    const onContextMenu = useCallback((e: MouseEvent<HTMLElement>) => {
        e.preventDefault();
        setMenu({ anchor: null, x: e.clientX, y: e.clientY });
    }, []);
    const closeMenu = useCallback(() => setMenu(null), []);
    const details = useCallback(() => {
        setMenu(null);
        open();
    }, [ open ]);

    const title = subtitle(item);

    return (
        <div
            className='jbd-card'
            // hover preview (jellyboost/hoverPreview): the trailer, from the library when the title is there
            data-jb-preview={`${item.mediaType}/${item.tmdbId}`}
            data-jb-preview-id={item.jellyfinId ?? undefined}
            data-jb-preview-backdrop={item.backdropPath ?? undefined}
            onContextMenu={onContextMenu}
        >
            <div className={classNames('jbd-art', { 'jbd-art-empty': !imgUrl })}>
                {imgUrl ? <img src={imgUrl} alt='' loading='lazy' /> : <span className='jbd-art-title'>{item.title}</span>}
                {item.rank ? <span className='jbd-badge'>{`#${item.rank}`}</span> : null}
                {badge && <StatusBadge badge={badge} item={item} />}
                {/* pointer only: the keyboard reaches Play through the menu */}
                <span className='jbd-art-play'>
                    {inLibrary && (
                        <button type='button' className='jbd-play-disc' tabIndex={-1} aria-label={globalize.translate('JellyboostPlay')} onClick={play}>
                            <PlayArrow aria-hidden='true' />
                        </button>
                    )}
                </span>
            </div>
            {/* the card's one control: it covers the card, and the overflow button sits above it */}
            <button type='button' className='jbd-card-hit' aria-label={`${item.title}, ${title}`} onClick={open} />
            <div className='jbd-card-meta'>
                <div>
                    <div className='jbd-ttl'>{item.title}</div>
                    <div className='jbd-sub'>{title}</div>
                </div>
                <button
                    type='button'
                    className='jbd-card-more'
                    aria-label={globalize.translate('JellyboostMoreActions')}
                    aria-haspopup='menu'
                    onClick={openMenu}
                >
                    <MoreVert aria-hidden='true' />
                </button>
            </div>
            {menu && (
                <Menu
                    open
                    onClose={closeMenu}
                    anchorEl={menu.anchor}
                    anchorReference={menu.anchor ? 'anchorEl' : 'anchorPosition'}
                    anchorPosition={menu.anchor ? undefined : { top: menu.y ?? 0, left: menu.x ?? 0 }}
                    slotProps={{ paper: { className: 'jbd-menu' } }}
                >
                    {inLibrary && (
                        <MenuItem className='jbd-menu-item' onClick={play}>
                            <PlayArrow aria-hidden='true' />
                            {globalize.translate('JellyboostPlay')}
                        </MenuItem>
                    )}
                    <MenuItem className='jbd-menu-item' onClick={details}>
                        <InfoOutlined aria-hidden='true' />
                        {globalize.translate('JellyboostDetails')}
                    </MenuItem>
                    <MenuItem
                        className='jbd-menu-item'
                        component='a'
                        href={`https://www.themoviedb.org/${item.mediaType}/${item.tmdbId}`}
                        target='_blank'
                        rel='noopener noreferrer'
                        onClick={closeMenu}
                    >
                        <OpenInNew aria-hidden='true' />
                        {globalize.translate('JellyboostOpenTmdb')}
                    </MenuItem>
                </Menu>
            )}
        </div>
    );
};

export default PosterCard;
