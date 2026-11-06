import Alert from '@mui/material/Alert';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';

import { useGrabHealth } from 'jellyboost/grab/hooks';

import { connectionLabel, connectionTone, degradedLabel } from './labels';

const up = (ok: boolean) => ok ? 'ok' : 'down';

/** The health line: the services grab depends on, dry run, what is degraded, the version. */
export const StatusSection: FC = () => {
    const health = useGrabHealth();
    const data = health.data;

    if (health.isError) return <Alert severity='error'>{health.error.message}</Alert>;
    if (!data) return null;

    const service = (name: string, state: string) => (
        <Chip
            size='small'
            variant='outlined'
            color={connectionTone(state)}
            label={globalize.translate('JellyboostGrabServiceState', name, connectionLabel(state))}
        />
    );

    return (
        <Stack spacing={1.5}>
            <Stack direction='row' useFlexGap sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                {service('Prowlarr', up(data.prowlarr))}
                {/* without its password grab does not use Deluge at all (staging): not set up, not down */}
                {service('Deluge', data.degraded.includes('deluge-password') ? 'off' : up(data.deluge))}
                {service('Jellyboost', data.jellyboost)}
                {data.align !== undefined && service(globalize.translate('JellyboostGrabAlignWorker'), data.align == null ? 'off' : up(data.align.alive))}
                {data.dryRun && <Chip size='small' color='warning' label={globalize.translate('JellyboostGrabDryRun')} />}
                <Typography variant='body2' color='text.secondary'>
                    {globalize.translate('JellyboostGrabVersion', data.version)}
                </Typography>
            </Stack>
            <Typography variant='body2' color='text.secondary'>
                {globalize.translate('JellyboostGrabCounts', data.titles, data.files, data.downloadsActive)}
            </Typography>
            {data.degraded.length > 0 && (
                <Alert severity='warning'>
                    {globalize.translate('JellyboostGrabDegraded', data.degraded.map(degradedLabel).join(', '))}
                </Alert>
            )}
            {data.dryRun && <Typography variant='body2' color='text.secondary'>{globalize.translate('JellyboostGrabDryRunHelp')}</Typography>}
        </Stack>
    );
};
