import Box from '@mui/material/Box';
import React, { type FC, type PropsWithChildren, useCallback, useLayoutEffect, useRef } from 'react';

import CardText from 'components/cardbuilder/Card/CardText';
import CardWrapper from 'components/cardbuilder/Card/CardWrapper';
import { appRouter } from 'components/router/appRouter';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';

import { defaultViewState } from 'jellyboost/discover/catalogState';
import { tmdbImage } from 'jellyboost/discover/format';
import { useDiscoverRows, useRecommendations } from 'jellyboost/discover/hooks';
import { itemKey } from 'jellyboost/discover/status';
import type { DiscoverItem, ServiceInfo } from 'jellyboost/discover/types';

import DiscoverCard from '../discover/DiscoverCard';
import DiscoverSection from '../discover/DiscoverSection';
import { discoverHref } from '../discover/DiscoverView';
import { lastMediaType } from '../discover/typePreference';

type PausableElement = HTMLElement & { pause?: () => void, resume?: () => Promise<void> };

/**
 * The home page pauses and resumes every `.itemsContainer` of its sections when another home tab is
 * selected, and expects each to have `pause()` (the legacy `emby-itemscontainer` element has). The
 * container of a React row does not: give it no-op ones, there is nothing to pause.
 */
const HomeRowHost: FC<PropsWithChildren> = ({ children }) => {
    const ref = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        ref.current?.querySelectorAll<PausableElement>('.itemsContainer').forEach(container => {
            container.pause ??= () => undefined;
            container.resume ??= () => Promise.resolve();
        });
    });

    return <div ref={ref}>{children}</div>;
};

interface ServiceTileProps {
    service: ServiceInfo
}

/** A service tile: its logo on a dark plate (TMDB logos are made for dark backgrounds), name below. */
const ServiceTile: FC<ServiceTileProps> = ({ service }) => {
    const logo = tmdbImage(service.logoPath, 'w300');
    const href = discoverHref({ ...defaultViewState(lastMediaType()), tab: String(service.providerId) });

    return (
        <CardWrapper className='card overflowBackdropCard card-hoverable jellyboost-service-tile' dataAttributes={{}}>
            <div className='cardBox cardBox-bottompadded'>
                <div className='cardScalable'>
                    <div className='cardPadder cardPadder-overflowBackdrop' />
                    <Box
                        component='a'
                        className='cardContent'
                        href={href}
                        aria-label={service.name}
                        sx={{ display: 'block', color: 'inherit', textDecoration: 'none' }}
                    >
                        <Box
                            className='cardImageContainer'
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxSizing: 'border-box',
                                bgcolor: '#14141a',
                                color: '#fff'
                            }}
                        >
                            {logo ? (
                                <Box
                                    component='img'
                                    src={logo}
                                    alt=''
                                    loading='lazy'
                                    sx={{ width: '70%', height: '70%', objectFit: 'contain' }}
                                />
                            ) : (
                                <span>{service.name}</span>
                            )}
                        </Box>
                    </Box>
                </div>
                <CardText
                    className='cardText cardTextCentered cardText-first'
                    textLine={{ title: service.name }}
                />
            </div>
        </CardWrapper>
    );
};

/** "Discover": one tile per streaming service; the title opens the Discover page. */
export const ServicesHomeRow: FC = () => {
    const { data } = useDiscoverRows();
    if (!data?.services.length) return null;

    return (
        <HomeRowHost>
            <DiscoverSection
                nested
                title={globalize.translate('JellyboostToDiscover')}
                url={discoverHref(defaultViewState(lastMediaType()))}
            >
                {data.services.map(service => <ServiceTile key={service.providerId} service={service} />)}
            </DiscoverSection>
        </HomeRowHost>
    );
};

/** "Recommended for you": titles of the library that the user has not watched. */
export const RecommendedHomeRow: FC = () => {
    const { data } = useRecommendations('all', true);

    const open = useCallback((item: DiscoverItem) => {
        if (item.jellyfinId) appRouter.showItem(item.jellyfinId, ServerConnections.currentApiClient()?.serverId());
    }, []);

    const items = data?.items.filter(item => item.jellyfinId) ?? [];
    if (!items.length) return null;

    return (
        <HomeRowHost>
            <DiscoverSection nested title={globalize.translate('JellyboostForYou')}>
                {items.map(item => (
                    <DiscoverCard key={itemKey(item)} item={item} hideAvailable onOpen={open} />
                ))}
            </DiscoverSection>
        </HomeRowHost>
    );
};
