import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';

import { useLeavingNotices } from 'jellyboost/prune/hooks';
import { canKeep, noticesForItem } from 'jellyboost/prune/notices';

import { countdownText, KeepButton, KeepForeverButton, useKeepWithUndo } from './LeavingActions';

interface Props {
    item: { Id?: string | null, Type?: string | null, SeasonId?: string | null }
}

/**
 * On the details page of a title that is leaving: the countdown and, for people who may, "Keep it" (the button of the
 * home cards). A series lists its seasons that are leaving. Nothing is shown for a title that is not leaving.
 */
const LeavingPanel: FC<Props> = ({ item }) => {
    const { data } = useLeavingNotices();
    const { keep, keepForever, isBusy, snackbar } = useKeepWithUndo();
    const notices = noticesForItem(item, data?.notices);
    const userMayKeep = data?.canKeep === true;

    if (!notices.length) return <div>{snackbar}</div>;

    const mayKeepAny = notices.some(n => canKeep(n, userMayKeep));
    return (
        <Box className='jellyboost-leaving-panel'>
            {notices.map(notice => (
                <div key={notice.id} className='jellyboost-leaving-line'>
                    <Typography component='span' sx={{ fontWeight: 600 }}>
                        {item.Type === 'Series' && notice.seasonNumber !== null ? `${globalize.translate('JellyboostLeavingSeasonNumber', notice.seasonNumber)} · ` : ''}
                        {countdownText(notice)}
                    </Typography>
                    <KeepButton notice={notice} userMayKeep={userMayKeep} onKeep={keep} busy={isBusy(notice)} size='medium' />
                    <KeepForeverButton notice={notice} userMayKeep={userMayKeep} onKeepForever={keepForever} busy={isBusy(notice)} size='medium' />
                </div>
            ))}
            <Typography variant='body2' color='text.secondary'>
                {globalize.translate(mayKeepAny ? 'JellyboostLeavingPanelHelpKeep' : 'JellyboostLeavingPanelHelp')}
            </Typography>
            {snackbar}
        </Box>
    );
};

export default LeavingPanel;
