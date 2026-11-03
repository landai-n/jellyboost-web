import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useMutation } from '@tanstack/react-query';
import React, { type FC, type ReactNode, useCallback } from 'react';

import globalize from 'lib/globalize';

import { discoverApi } from 'jellyboost/discover/client';
import type { TestService } from 'jellyboost/discover/types';

export const Section: FC<{ title: string, children: ReactNode }> = ({ title, children }) => (
    <Stack spacing={2}>
        <Typography variant='h2'>{title}</Typography>
        {children}
    </Stack>
);

interface TestButtonProps {
    service: TestService
    label: string
    credentials: () => { url?: string, apiKey: string }
    /** Called after a successful test of Radarr/Sonarr, to load its profiles and root folders. */
    onTested?: () => Promise<void>
}

/** "Test" with what is typed in the form (not saved yet). */
export const TestButton: FC<TestButtonProps> = ({ service, label, credentials, onTested }) => {
    const test = useMutation({
        mutationFn: async () => {
            const result = await discoverApi.test(service, credentials());
            await onTested?.();
            return result;
        }
    });
    const { mutate } = test;
    const onClick = useCallback(() => mutate(), [ mutate ]);

    return (
        <Stack direction='row' spacing={2} sx={{ alignItems: 'center' }}>
            <Button variant='outlined' disabled={test.isPending} onClick={onClick}>{label}</Button>
            {test.isPending && <Typography variant='body2'>{globalize.translate('JellyboostAdminTesting')}</Typography>}
            {test.isSuccess && <Typography variant='body2' color='success.main'>✔ {test.data.message}</Typography>}
            {test.isError && <Typography variant='body2' color='error'>✖ {test.error.message}</Typography>}
        </Stack>
    );
};
