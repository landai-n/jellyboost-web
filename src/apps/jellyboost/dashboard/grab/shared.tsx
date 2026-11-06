import Chip from '@mui/material/Chip';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';

/** The release came from a private tracker: ratio and seeding time matter. */
export const PrivateChip: FC = () => (
    <Chip size='small' variant='outlined' color='warning' label={globalize.translate('JellyboostGrabPrivate')} />
);

/** An indexer name, with the "private" chip when it is. */
export const Indexer: FC<{ name: string, isPrivate: boolean }> = ({ name, isPrivate }) => (
    <Stack direction='row' spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
        <span>{name}</span>
        {isPrivate && <PrivateChip />}
    </Stack>
);

/** A bar with the percentage next to it (0-100). */
export const Percent: FC<{ value: number }> = ({ value }) => {
    const rounded = Math.round(Math.min(100, Math.max(0, value)));
    return (
        <Stack direction='row' spacing={1} sx={{ alignItems: 'center', minWidth: 120 }}>
            <LinearProgress variant='determinate' value={rounded} sx={{ flex: 1, height: 6, borderRadius: 3 }} />
            <Typography variant='caption' sx={{ minWidth: '4ch', textAlign: 'right' }}>{rounded}%</Typography>
        </Stack>
    );
};
