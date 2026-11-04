import classNames from 'classnames';
import React, { type FC, type KeyboardEvent, useCallback, useState } from 'react';

import CardText from 'components/cardbuilder/Card/CardText';
import CardWrapper from 'components/cardbuilder/Card/CardWrapper';
import { appRouter } from 'components/router/appRouter';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';

import { useLeavingNotices } from 'jellyboost/prune/hooks';
import { displayNames, pending, sortedBySoonest } from 'jellyboost/prune/notices';
import type { PruneNotice } from 'jellyboost/prune/types';

import DiscoverSection from '../discover/DiscoverSection';
import { HomeRowHost } from '../homesections/HomeRows';
import { KeepButton, KeepForeverButton, LeavingBadge, useKeepWithUndo } from './LeavingActions';

const posterUrl = (id: string): string | undefined =>
    ServerConnections.currentApiClient()?.getScaledImageUrl(id, { type: 'Primary', maxWidth: 400, quality: 90 });

interface LeavingCardProps {
    notice: PruneNotice
    userMayKeep: boolean
    onKeep: (notice: PruneNotice) => void
    onKeepForever: (notice: PruneNotice) => void
    busy: boolean
}

/** A poster with the countdown on it and, for people who may, "Keep it" below. */
const LeavingCard: FC<LeavingCardProps> = ({ notice, userMayKeep, onKeep, onKeepForever, busy }) => {
    const names = displayNames(notice);
    // a season without a poster of its own shows its series'
    const [ fallback, setFallback ] = useState(false);
    const imageId = fallback && notice.seriesId ? notice.seriesId : notice.itemId;
    const url = posterUrl(imageId);

    const open = useCallback(() => {
        appRouter.showItem(notice.itemId, ServerConnections.currentApiClient()?.serverId());
    }, [ notice.itemId ]);
    const onKeyDown = useCallback((e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open();
        }
    }, [ open ]);
    const onError = useCallback(() => setFallback(true), []);

    return (
        <CardWrapper className='card overflowPortraitCard card-hoverable jellyboost-leaving-card' dataAttributes={{}}>
            <div className='cardBox cardBox-bottompadded'>
                <div className='cardScalable'>
                    <div className='cardPadder cardPadder-overflowPortrait' />
                    <div
                        className={classNames('cardImageContainer coveredImage cardContent jellyboost-leaving-img')}
                        role='button'
                        tabIndex={0}
                        aria-label={names.title}
                        onClick={open}
                        onKeyDown={onKeyDown}
                    >
                        {url && <img src={url} alt='' loading='lazy' className='cardImage' onError={onError} style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', inset: 0 }} />}
                        {!url && names.title}
                    </div>
                    <LeavingBadge notice={notice} />
                </div>
                <CardText className='cardText cardTextCentered cardText-first' textLine={{ title: names.title }} />
                {names.seasonNumber !== null && (
                    <CardText
                        className='cardText cardTextCentered cardText-secondary'
                        textLine={{ title: globalize.translate('JellyboostLeavingSeasonNumber', names.seasonNumber) }}
                    />
                )}
                <div className='jellyboost-leaving-keep'>
                    <KeepButton notice={notice} userMayKeep={userMayKeep} onKeep={onKeep} busy={busy} />
                    <KeepForeverButton notice={notice} userMayKeep={userMayKeep} onKeepForever={onKeepForever} busy={busy} />
                </div>
            </div>
        </CardWrapper>
    );
};

/** "Leaving Jellyboost soon": the first row of the home page, only when something the user can see is leaving. */
export const LeavingHomeRow: FC = () => {
    const { data } = useLeavingNotices();
    const { keep, keepForever, isBusy, snackbar } = useKeepWithUndo();

    const notices = sortedBySoonest(pending(data?.notices));
    // the snackbar stays mounted after the last card is kept, so the undo is still there
    if (!notices.length) return <div>{snackbar}</div>;

    return (
        <HomeRowHost>
            <DiscoverSection nested title={globalize.translate('JellyboostLeavingTitle')} className='jellyboost-leaving-row'>
                {notices.map(notice => (
                    <LeavingCard
                        key={notice.id}
                        notice={notice}
                        userMayKeep={data?.canKeep === true}
                        onKeep={keep}
                        onKeepForever={keepForever}
                        busy={isBusy(notice)}
                    />
                ))}
            </DiscoverSection>
            {snackbar}
        </HomeRowHost>
    );
};
