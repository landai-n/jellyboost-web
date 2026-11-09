import React, { type FC, type PropsWithChildren, useLayoutEffect, useRef } from 'react';

import CardText from 'components/cardbuilder/Card/CardText';
import CardWrapper from 'components/cardbuilder/Card/CardWrapper';
import globalize from 'lib/globalize';

import { defaultViewState } from 'jellyboost/discover/catalogState';
import { tmdbImage } from 'jellyboost/discover/format';
import { useDiscoverRows } from 'jellyboost/discover/hooks';
import type { ServiceInfo } from 'jellyboost/discover/types';

import DiscoverSection from '../discover/DiscoverSection';
import { discoverHref } from '../discover/DiscoverView';
import { lastMediaType } from '../discover/typePreference';

type PausableElement = HTMLElement & { pause?: () => void, resume?: () => Promise<void> };

/**
 * The home page pauses and resumes every `.itemsContainer` of its sections when another home tab is
 * selected, and expects each to have `pause()` (the legacy `emby-itemscontainer` element has). The
 * container of a React row does not: give it no-op ones, there is nothing to pause.
 */
export const HomeRowHost: FC<PropsWithChildren> = ({ children }) => {
    const ref = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        ref.current?.querySelectorAll<PausableElement>('.itemsContainer').forEach(container => {
            container.pause ??= () => undefined;
            container.resume ??= () => Promise.resolve();
        });
    });

    return <div ref={ref} className='dscv-root'>{children}</div>;
};

interface ServiceTileProps {
    service: ServiceInfo
}

/** A service tile: its logo on a dark plate (TMDB logos are made for dark backgrounds), name below. */
const ServiceTile: FC<ServiceTileProps> = ({ service }) => {
    const logo = tmdbImage(service.logoPath, 'w300');
    const href = discoverHref({ ...defaultViewState(lastMediaType()), tab: String(service.providerId) });

    return (
        <CardWrapper className='card overflowBackdropCard card-hoverable dscv-service jellyboost-service-tile' dataAttributes={{}}>
            <div className='cardBox cardBox-bottompadded'>
                <div className='cardScalable'>
                    <div className='cardPadder cardPadder-overflowBackdrop' />
                    <a className='cardImageContainer cardContent dscv-img dscv-plate' href={href} aria-label={service.name}>
                        {logo ? <img src={logo} alt='' loading='lazy' /> : <span>{service.name}</span>}
                    </a>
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
