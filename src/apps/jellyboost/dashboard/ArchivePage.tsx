import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { useNamedConfiguration } from 'hooks/useNamedConfiguration';
import globalize from 'lib/globalize';

import { CONFIG_KEY, readConfig } from 'jellyboost/archive/config';
import { useArchiveStatus } from 'jellyboost/archive/hooks';

import { Section } from './Section';
import { ItemActionsSection } from './archive/ItemActionsSection';
import { JobsSection } from './archive/JobsSection';
import { PolicyPreviewSection } from './archive/PolicyPreviewSection';
import { SettingsSection } from './archive/SettingsSection';
import { LtsFullBanner, StatusSection } from './archive/StatusSection';

/** Dashboard > Jellyboost > Archive: state of the tiered storage, its jobs, its settings and manual moves. */
const ArchivePage: FC = () => {
    const status = useArchiveStatus();
    const config = useNamedConfiguration(CONFIG_KEY);

    if (config.isPending || status.isPending) return <Loading />;

    const enabled = status.data?.enabled === true;
    const marginGB = readConfig(config.data).StsFreeSpaceMarginGB;

    return (
        <Page
            id='jellyboostArchivePage'
            title={globalize.translate('JellyboostArchiveTitle')}
            className='mainAnimatedPage type-interior'
        >
            <Box className='content-primary'>
                <Stack spacing={4}>
                    <Stack spacing={1}>
                        <Typography variant='h1'>{globalize.translate('JellyboostArchiveTitle')}</Typography>
                        <Typography>{globalize.translate('JellyboostArchiveIntro')}</Typography>
                    </Stack>

                    {status.isError && <Alert severity='error'>{globalize.translate('JellyboostError', 'Jellyboost/Archive/Status')}</Alert>}
                    {status.data && !enabled && <Alert severity='info'>{globalize.translate('JellyboostArchiveDisabled')}</Alert>}

                    {status.data && enabled && (
                        <>
                            <LtsFullBanner status={status.data} />
                            <Section title={globalize.translate('JellyboostArchiveStatus')}>
                                <StatusSection status={status.data} marginGB={marginGB} />
                            </Section>
                            <Section title={globalize.translate('JellyboostArchiveJobs')}>
                                <JobsSection status={status.data} statusUpdatedAt={status.dataUpdatedAt} />
                            </Section>
                            <Section title={globalize.translate('JellyboostArchivePolicyPreview')}>
                                <PolicyPreviewSection />
                            </Section>
                            <Section title={globalize.translate('JellyboostArchiveManual')}>
                                <Typography color='text.secondary'>{globalize.translate('JellyboostArchiveManualHelp')}</Typography>
                                <ItemActionsSection />
                            </Section>
                        </>
                    )}

                    <Section title={globalize.translate('JellyboostArchiveSettings')}>
                        {config.isError ?
                            <Alert severity='error'>{globalize.translate('JellyboostError', CONFIG_KEY)}</Alert> :
                            <SettingsSection raw={config.data} />}
                    </Section>
                </Stack>
            </Box>
        </Page>
    );
};

export default ArchivePage;
