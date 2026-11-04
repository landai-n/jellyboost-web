import { getConfigurationApi } from '@jellyfin/sdk/lib/utils/api/configuration-api';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import { QUERY_KEY as NAMED_CONFIGURATION_KEY } from 'hooks/useNamedConfiguration';
import globalize from 'lib/globalize';

import { pascalKeys } from 'jellyboost/discover/config';
import { QUERY_KEY as PRUNE_QUERY_KEY } from 'jellyboost/prune/hooks';
import { CONFIG_KEY, type ConfigForm, isValid, NUMBER_FIELDS, readConfig, toForm, toPayload, validate } from 'jellyboost/prune/config';

interface Props {
    /** The saved configuration, as the server sent it. */
    raw: unknown
}

/** The `jellyboost-prune` configuration: off by default; the numbers apply at the next run, without a restart. */
export const SettingsSection: FC<Props> = ({ raw }) => {
    const { api } = useApi();
    const queryClient = useQueryClient();
    const [ form, setFormState ] = useState<ConfigForm>(() => toForm(readConfig(raw)));
    const [ touched, setTouched ] = useState(false);
    const errors = touched ? validate(form) : {};

    const onText = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        setFormState(prev => ({ ...prev, [e.target.name]: e.target.value }));
    }, []);
    const onEnabled = useCallback((e: ChangeEvent<HTMLInputElement>) => setFormState(prev => ({ ...prev, Enabled: e.target.checked })), []);

    const save = useMutation({
        mutationFn: async () => {
            if (!api) throw new Error('No Api instance available');
            const configApi = getConfigurationApi(api);
            // the latest saved values, so that settings this page does not know about are kept
            const { data: latest } = await configApi.getNamedConfiguration({ key: CONFIG_KEY });
            await configApi.updateNamedConfiguration({ key: CONFIG_KEY, body: JSON.stringify(toPayload(pascalKeys<Record<string, unknown>>(latest), form)) });
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: [ NAMED_CONFIGURATION_KEY, CONFIG_KEY ] });
            await queryClient.invalidateQueries({ queryKey: [ PRUNE_QUERY_KEY ] });
        }
    });
    const { mutate } = save;
    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        setTouched(true);
        if (isValid(validate(form))) mutate();
    }, [ form, mutate ]);

    const errorText = (error: string | undefined, min: number, max: number) => {
        if (error === 'range') return globalize.translate('JellyboostPruneCfgRange', min, max);
        if (error === 'order') return globalize.translate('JellyboostPruneCfgOrder');
        return undefined;
    };

    return (
        <Box component='form' onSubmit={onSubmit} noValidate>
            <Stack spacing={2.5} sx={{ maxWidth: 640 }}>
                <Box>
                    <FormControlLabel
                        label={globalize.translate('JellyboostPruneCfgEnabled')}
                        control={<Checkbox checked={form.Enabled} onChange={onEnabled} />}
                    />
                    <FormHelperText sx={{ ml: 4 }}>{globalize.translate('JellyboostPruneCfgEnabledHelp')}</FormHelperText>
                </Box>
                {NUMBER_FIELDS.map(field => (
                    <TextField
                        key={field.key}
                        name={field.key}
                        type='number'
                        value={form[field.key]}
                        onChange={onText}
                        label={globalize.translate(field.label)}
                        helperText={errorText(errors[field.key], field.min, field.max) ?? globalize.translate(`${field.label}Help`)}
                        error={!!errors[field.key]}
                        slotProps={{ htmlInput: { min: field.min, max: field.max, step: 1 } }}
                    />
                ))}
                {save.isSuccess && <Alert severity='success'>{globalize.translate('SettingsSaved')}</Alert>}
                {save.isError && <Alert severity='error'>{save.error.message}</Alert>}
                <Box>
                    <Button type='submit' size='large' disabled={save.isPending}>{globalize.translate('Save')}</Button>
                </Box>
            </Stack>
        </Box>
    );
};
