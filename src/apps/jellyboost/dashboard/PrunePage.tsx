import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { useNamedConfiguration } from 'hooks/useNamedConfiguration';
import globalize from 'lib/globalize';

import { CONFIG_KEY, readConfig } from 'jellyboost/prune/config';

import { Section } from './Section';
import { KeptForeverSection } from './prune/KeptForeverSection';
import { LogSection } from './prune/LogSection';
import { NoticesSection } from './prune/NoticesSection';
import { PreviewSection } from './prune/PreviewSection';
import { SettingsSection } from './prune/SettingsSection';

/** Dashboard > Jellyboost > Automatic pruning: the dry run, the notices now, the history and the settings. */
const PrunePage: FC = () => {
    const config = useNamedConfiguration(CONFIG_KEY);

    if (config.isPending) return <Loading />;

    const enabled = readConfig(config.data).Enabled;

    return (
        <Page
            id='jellyboostPrunePage'
            title={globalize.translate('JellyboostPruneTitle')}
            className='mainAnimatedPage type-interior'
        >
            <Box className='content-primary'>
                <Stack spacing={4}>
                    <Stack spacing={1}>
                        <Typography variant='h1'>{globalize.translate('JellyboostPruneTitle')}</Typography>
                        <Typography>{globalize.translate('JellyboostPruneIntro')}</Typography>
                        {!enabled && <Alert severity='info'>{globalize.translate('JellyboostPruneOff')}</Alert>}
                    </Stack>

                    <Section title={globalize.translate('JellyboostPrunePreview')}>
                        <PreviewSection />
                    </Section>
                    <Section title={globalize.translate('JellyboostPruneNotices')}>
                        <NoticesSection />
                    </Section>
                    <Section title={globalize.translate('JellyboostKeptForeverTitle')}>
                        <KeptForeverSection />
                    </Section>
                    <Section title={globalize.translate('JellyboostPruneLog')}>
                        <LogSection />
                    </Section>
                    <Section title={globalize.translate('JellyboostPruneSettings')}>
                        {config.isError ?
                            <Alert severity='error'>{globalize.translate('JellyboostError', CONFIG_KEY)}</Alert> :
                            <SettingsSection raw={config.data} />}
                    </Section>
                </Stack>
            </Box>
        </Page>
    );
};

export default PrunePage;
