import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import globalize from 'lib/globalize';

import { useGrabSettings } from 'jellyboost/grab/hooks';

import { SettingsForm } from './grab/SettingsForm';

/** Dashboard > Jellyboost > Grab settings: the form comes from the list of settings jellyboost-grab sends. */
const GrabSettingsPage: FC = () => {
    const settings = useGrabSettings();

    return (
        <Page
            id='jellyboostGrabSettingsPage'
            title={globalize.translate('JellyboostGrabSettingsTitle')}
            className='mainAnimatedPage type-interior'
        >
            <Box className='content-primary'>
                <Stack spacing={4}>
                    <Stack spacing={1}>
                        <Typography variant='h1'>{globalize.translate('JellyboostGrabSettingsTitle')}</Typography>
                        <Typography>{globalize.translate('JellyboostGrabSettingsIntro')}</Typography>
                    </Stack>

                    {settings.isPending && <Loading />}
                    {settings.isError && <Alert severity='error'>{settings.error.message}</Alert>}
                    {settings.data && <SettingsForm settings={settings.data.settings} ladder={settings.data.ladder} />}
                </Stack>
            </Box>
        </Page>
    );
};

export default GrabSettingsPage;
