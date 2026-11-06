import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import { languageName } from 'jellyboost/grab/helpers';
import { usePreviewLadder } from 'jellyboost/grab/hooks';
import type { GrabLadderPreviewRequest, GrabLadderTier } from 'jellyboost/grab/types';

const name = (language: string) => languageName(language, globalize.getCurrentLocale());

/** "original audio · French audio · English subtitles". */
export function tierNeeds(tier: GrabLadderTier, names: (language: string) => string = name): string {
    const parts = [
        ...(tier.original ? [ globalize.translate('JellyboostGrabLadderOriginal') ] : []),
        ...tier.audio.map(a => globalize.translate('JellyboostGrabLadderAudio', names(a))),
        ...tier.subs.map(s => globalize.translate('JellyboostGrabLadderSubs', names(s)))
    ];
    return parts.join(' · ');
}

const LadderList: FC<{ ladder: GrabLadderTier[] }> = ({ ladder }) => (
    <Stack component='ol' spacing={0.25} sx={{ m: 0, pl: 0, listStyle: 'none' }}>
        {ladder.map(t => (
            <Typography component='li' variant='body2' key={t.tier}>
                <Box component='span' sx={{ fontWeight: 600, display: 'inline-block', minWidth: '3ch' }}>{t.label}</Box>
                {' '}{tierNeeds(t)}
                {!t.original && <Box component='span' sx={{ color: 'text.secondary' }}> ({globalize.translate('JellyboostGrabLadderLast')})</Box>}
            </Typography>
        ))}
    </Stack>
);

interface LadderViewProps {
    /** The tiers the saved lists make. */
    ladder: GrabLadderTier[]
    /** The lists as edited, when either one is. */
    edited: GrabLadderPreviewRequest | null
}

/** The tiers the language lists make, and what edited lists would change before they are saved. */
export const LadderView: FC<LadderViewProps> = ({ ladder, edited }) => {
    const preview = usePreviewLadder();
    const { mutate, reset } = preview;
    const onPreview = useCallback(() => {
        if (edited) mutate(edited);
    }, [ edited, mutate ]);
    const shown = edited && preview.data && !preview.isPending;

    return (
        <Stack spacing={1.5}>
            <Typography variant='subtitle2'>{globalize.translate('JellyboostGrabLadder')}</Typography>
            <LadderList ladder={ladder} />
            {edited && (
                <Box>
                    <Button size='small' variant='outlined' disabled={preview.isPending} onClick={onPreview}>
                        {globalize.translate('JellyboostGrabLadderPreview')}
                    </Button>
                </Box>
            )}
            {edited && preview.isError && <Alert severity='error' onClose={reset}>{preview.error.message}</Alert>}
            {shown && (
                <Alert severity='info' onClose={reset}>
                    <Stack spacing={1}>
                        <Typography variant='subtitle2'>{globalize.translate('JellyboostGrabLadderPreviewTitle')}</Typography>
                        <LadderList ladder={preview.data.ladder} />
                        <Typography variant='body2'>{globalize.translate('JellyboostGrabLadderMoves', preview.data.files, preview.data.titles)}</Typography>
                        <Typography variant='body2'>{globalize.translate('JellyboostGrabLadderFloor', preview.data.floorNow, preview.data.floor)}</Typography>
                        <Typography variant='body2'>{globalize.translate('JellyboostGrabLadderBelowBest', preview.data.belowBestNow, preview.data.belowBest)}</Typography>
                    </Stack>
                </Alert>
            )}
        </Stack>
    );
};
