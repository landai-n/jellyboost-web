import TextField from '@mui/material/TextField';
import React, { type ChangeEvent, type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import type { GrabConfiguration } from 'jellyboost/discover/types';

import { Section, TestButton } from './Section';

interface GrabSectionProps {
    form: GrabConfiguration
    onChange: (update: Partial<GrabConfiguration>) => void
}

/** URL and token of jellyboost-grab, the service that finds, downloads and upgrades the titles. */
const GrabSection: FC<GrabSectionProps> = ({ form, onChange }) => {
    const credentials = useCallback(
        () => ({ url: form.Url.trim(), apiKey: form.Token.trim(), tokenFile: form.TokenFile.trim() }),
        [ form.Url, form.Token, form.TokenFile ]
    );
    const onField = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        onChange({ [e.target.name]: e.target.value });
    }, [ onChange ]);

    return (
        <Section title={globalize.translate('JellyboostAdminGrab')}>
            <TextField
                name='Url'
                value={form.Url}
                onChange={onField}
                label={globalize.translate('JellyboostAdminGrabUrl')}
                helperText={globalize.translate('JellyboostAdminGrabUrlHelp')}
            />
            <TextField
                name='TokenFile'
                value={form.TokenFile}
                onChange={onField}
                label={globalize.translate('JellyboostAdminGrabTokenFile')}
                helperText={globalize.translate('JellyboostAdminGrabTokenFileHelp')}
            />
            <TextField
                name='Token'
                value={form.Token}
                onChange={onField}
                type='password'
                autoComplete='off'
                label={globalize.translate('JellyboostAdminGrabToken')}
                helperText={globalize.translate('JellyboostAdminGrabTokenHelp')}
            />
            <TestButton service='grab' label={globalize.translate('JellyboostAdminTest')} credentials={credentials} />
        </Section>
    );
};

export default GrabSection;
