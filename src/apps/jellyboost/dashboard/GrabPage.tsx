import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import Page from 'components/Page';
import globalize from 'lib/globalize';

import { Section } from './Section';
import { DownloadsSection } from './grab/DownloadsSection';
import { EventsSection } from './grab/EventsSection';
import { SeedingSection } from './grab/SeedingSection';
import { StatusSection } from './grab/StatusSection';
import { UpgradesSection } from './grab/UpgradesSection';
import { WantedSection } from './grab/WantedSection';

/** Dashboard > Jellyboost > Downloads: what jellyboost-grab is downloading, wants, upgrades and seeds. Refreshes every 10 s. */
const GrabPage: FC = () => (
    <Page
        id='jellyboostGrabPage'
        title={globalize.translate('JellyboostGrabTitle')}
        className='mainAnimatedPage type-interior'
    >
        <Box className='content-primary'>
            <Stack spacing={4}>
                <Stack spacing={1}>
                    <Typography variant='h1'>{globalize.translate('JellyboostGrabTitle')}</Typography>
                    <Typography>{globalize.translate('JellyboostGrabIntro')}</Typography>
                </Stack>

                <Section title={globalize.translate('JellyboostGrabStatus')}>
                    <StatusSection />
                </Section>
                <Section title={globalize.translate('JellyboostGrabDownloads')}>
                    <DownloadsSection />
                </Section>
                <Section title={globalize.translate('JellyboostGrabWanted')}>
                    <WantedSection />
                </Section>
                <Section title={globalize.translate('JellyboostGrabUpgrades')}>
                    <UpgradesSection />
                </Section>
                <Section title={globalize.translate('JellyboostGrabSeeding')}>
                    <SeedingSection />
                </Section>
                <Section title={globalize.translate('JellyboostGrabEvents')}>
                    <EventsSection />
                </Section>
            </Stack>
        </Box>
    </Page>
);

export default GrabPage;
