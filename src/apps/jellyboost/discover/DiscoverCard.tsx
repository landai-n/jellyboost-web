import Check from '@mui/icons-material/Check';
import Download from '@mui/icons-material/Download';
import Schedule from '@mui/icons-material/Schedule';
import Warning from '@mui/icons-material/Warning';
import classNames from 'classnames';
import React, { type FC, type KeyboardEvent, type ReactNode, useCallback } from 'react';

import './discover.scss';

import CardText from 'components/cardbuilder/Card/CardText';
import CardWrapper from 'components/cardbuilder/Card/CardWrapper';
import Image from 'components/common/Image';
import globalize from 'lib/globalize';

import { downloadStatusLabel, requestLabel } from 'jellyboost/discover/format';
import { discoverPoster } from 'jellyboost/discover/client';
import { type Badge, formatPercent, resolveBadge } from 'jellyboost/discover/status';
import type { DiscoverItem } from 'jellyboost/discover/types';
import { uiLocale } from 'jellyboost/locale';

export type DiscoverCardShape = 'portrait' | 'overflowPortrait';

const BADGE_ICON = {
    available: Check,
    partial: Check,
    requested: Schedule,
    downloading: Download,
    stalled: Warning
} as const;

const badgeTitle = (badge: Badge, item: DiscoverItem) => {
    if (badge.kind === 'downloading' || badge.kind === 'stalled') {
        return `${downloadStatusLabel(item.download?.status ?? 'downloading')} · ${formatPercent(badge.progress ?? 0, uiLocale())}`;
    }

    return globalize.translate({
        available: 'JellyboostAvailable',
        partial: 'JellyboostPartial',
        requested: 'JellyboostRequested'
    }[badge.kind]);
};

/** "2024 · Movie", the request state, or the title that a recommendation comes from. */
const secondLine = (item: DiscoverItem): string => {
    if (item.request) return requestLabel(item.request);
    if (item.because) {
        return globalize.translate(item.becauseFavorite ? 'JellyboostBecauseFavorite' : 'JellyboostBecause', item.because);
    }

    return [
        item.year ? String(item.year) : null,
        globalize.translate(item.mediaType === 'tv' ? 'JellyboostTv' : 'JellyboostMovie')
    ].filter(Boolean).join(' · ');
};

interface DiscoverCardProps {
    item: DiscoverItem
    shape?: DiscoverCardShape
    /** Library recommendations already say they are in the library: no "available" badge. */
    hideAvailable?: boolean
    onOpen: (item: DiscoverItem) => void
}

/**
 * A poster of a TMDB title, built from the same pieces as jellyfin-web's own React cards
 * (`CardWrapper`, `Image`, `CardText` and the card CSS classes). The stock `Card` needs a Jellyfin
 * item with image tags; ours comes from TMDB, so the image URL and the text lines are given directly.
 */
const DiscoverCard: FC<DiscoverCardProps> = ({ item, shape = 'overflowPortrait', hideAvailable = false, onOpen }) => {
    const imgUrl = discoverPoster(item);
    const badge = resolveBadge(item.status, item.download, hideAvailable || (!!item.because && !!item.jellyfinId));
    const BadgeIcon = badge ? BADGE_ICON[badge.kind] : null;

    const open = useCallback(() => onOpen(item), [ item, onOpen ]);
    const onKeyDown = useCallback((e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open();
        }
    }, [ open ]);

    let overlay: ReactNode = null;
    if (badge && BadgeIcon) {
        const status = badge.kind === 'downloading' || badge.kind === 'stalled' ?
            `downloading ${item.download?.status ?? ''}` :
            badge.kind;
        overlay = (
            <div className={`dscv-status ${status}`} title={badgeTitle(badge, item)}>
                <BadgeIcon aria-hidden='true' />
            </div>
        );
    }

    return (
        <CardWrapper
            className={classNames('card', `${shape}Card`, 'card-hoverable', 'dscv-card', 'jellyboost-discover-card')}
            dataAttributes={{}}
        >
            <div className='cardBox cardBox-bottompadded'>
                <div className='cardScalable'>
                    <div className={`cardPadder cardPadder-${shape}`} />
                    <div
                        className={classNames('cardImageContainer coveredImage cardContent dscv-img', { 'dscv-noimg': !imgUrl })}
                        role='button'
                        tabIndex={0}
                        aria-label={item.title}
                        onClick={open}
                        onKeyDown={onKeyDown}
                    >
                        {imgUrl ? <Image imgUrl={imgUrl} containImage={false} /> : item.title}
                        {item.rank ? <div className='dscv-rank'>{item.rank}</div> : null}
                        {overlay}
                        {badge?.progress !== undefined && (
                            <div className={`dscv-dlbar ${item.download?.status ?? ''}`} title={badgeTitle(badge, item)}>
                                <span style={{ width: `${(badge.progress * 100).toFixed(1)}%` }} />
                            </div>
                        )}
                    </div>
                </div>
                <CardText
                    className='cardText cardTextCentered cardText-first'
                    textLine={{ title: item.title }}
                />
                <CardText
                    className={classNames('cardText cardTextCentered cardText-secondary', { 'dscv-reqstate': !!item.request }, item.request?.state)}
                    textLine={{ title: secondLine(item) }}
                />
            </div>
        </CardWrapper>
    );
};

export default DiscoverCard;
