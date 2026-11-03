import Check from '@mui/icons-material/Check';
import Download from '@mui/icons-material/Download';
import Schedule from '@mui/icons-material/Schedule';
import Warning from '@mui/icons-material/Warning';
import Box from '@mui/material/Box';
import LinearProgress, { linearProgressClasses } from '@mui/material/LinearProgress';
import classNames from 'classnames';
import React, { type FC, type KeyboardEvent, type ReactNode, useCallback } from 'react';

import CardText from 'components/cardbuilder/Card/CardText';
import CardWrapper from 'components/cardbuilder/Card/CardWrapper';
import { getDefaultBackgroundClass } from 'components/cardbuilder/cardBuilderUtils';
import Image from 'components/common/Image';
import globalize from 'lib/globalize';

import { downloadStatusLabel, requestLabel, tmdbImage } from 'jellyboost/discover/format';
import { type Badge, formatPercent, resolveBadge } from 'jellyboost/discover/status';
import type { DiscoverItem } from 'jellyboost/discover/types';

export type DiscoverCardShape = 'portrait' | 'overflowPortrait';

const BADGE_ICON = {
    available: Check,
    partial: Check,
    requested: Schedule,
    downloading: Download,
    stalled: Warning
} as const;

const BADGE_COLOR = {
    available: 'success.main',
    partial: 'success.dark',
    requested: 'info.main',
    downloading: 'primary.main',
    stalled: 'warning.main'
} as const;

const badgeTitle = (badge: Badge, item: DiscoverItem) => {
    if (badge.kind === 'downloading' || badge.kind === 'stalled') {
        return `${downloadStatusLabel(item.download?.status ?? 'downloading')} · ${formatPercent(badge.progress ?? 0)}`;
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
    const imgUrl = tmdbImage(item.posterPath, 'w342');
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
        overlay = (
            <Box className='indicators'>
                <Box className='cardIndicators'>
                    <Box
                        className='indicator'
                        title={badgeTitle(badge, item)}
                        sx={{
                            bgcolor: BADGE_COLOR[badge.kind],
                            color: '#fff',
                            boxShadow: 2
                        }}
                    >
                        <BadgeIcon className='indicatorIcon' sx={{ fontSize: '1.3em' }} />
                    </Box>
                </Box>
            </Box>
        );
    }

    return (
        <CardWrapper
            className={classNames('card', `${shape}Card`, 'card-hoverable', 'jellyboost-discover-card')}
            dataAttributes={{}}
        >
            <div className='cardBox cardBox-bottompadded'>
                <div className='cardScalable'>
                    <div className={`cardPadder cardPadder-${shape}`} />
                    <div
                        className={classNames('cardContent', { [getDefaultBackgroundClass(item.title)]: !imgUrl })}
                        role='button'
                        tabIndex={0}
                        aria-label={item.title}
                        onClick={open}
                        onKeyDown={onKeyDown}
                    >
                        <div className='cardImageContainer coveredImage'>
                            {imgUrl ? (
                                <Image imgUrl={imgUrl} containImage={false} />
                            ) : (
                                <Box className='cardText cardDefaultText'>{item.title}</Box>
                            )}

                            {overlay}

                            {item.rank ? (
                                <Box
                                    aria-hidden='true'
                                    sx={{
                                        position: 'absolute',
                                        left: '0.3em',
                                        bottom: '0.1em',
                                        zIndex: 1,
                                        fontSize: '2.6em',
                                        fontWeight: 800,
                                        lineHeight: 1,
                                        color: '#fff',
                                        textShadow: '0 0 6px rgba(0, 0, 0, 0.9), 0 2px 12px rgba(0, 0, 0, 0.8)'
                                    }}
                                >
                                    {item.rank}
                                </Box>
                            ) : null}

                            {badge?.progress !== undefined && (
                                <LinearProgress
                                    className='itemLinearProgress'
                                    variant='determinate'
                                    value={badge.progress * 100}
                                    sx={{
                                        [`& .${linearProgressClasses.bar}`]: {
                                            borderRadius: 5,
                                            bgcolor: badge.kind === 'stalled' ? 'warning.main' : 'primary.main'
                                        }
                                    }}
                                />
                            )}
                        </div>
                    </div>
                </div>
                <CardText
                    className='cardText cardTextCentered cardText-first'
                    textLine={{ title: item.title }}
                />
                <CardText
                    className='cardText cardTextCentered cardText-secondary'
                    textLine={{ title: secondLine(item) }}
                />
            </div>
        </CardWrapper>
    );
};

export default DiscoverCard;
