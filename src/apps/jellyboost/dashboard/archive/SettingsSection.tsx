import { getConfigurationApi } from '@jellyfin/sdk/lib/utils/api/configuration-api';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import { QUERY_KEY as NAMED_CONFIGURATION_KEY } from 'hooks/useNamedConfiguration';
import globalize from 'lib/globalize';

import {
    CONFIG_KEY,
    type ConfigErrors,
    type ConfigForm,
    isValid,
    needsRestart,
    NUMBER_FIELDS,
    POLICY_NUMBER_FIELDS,
    readConfig,
    toForm,
    toPayload,
    validate
} from 'jellyboost/archive/config';
import { pascalKeys } from 'jellyboost/discover/config';

const errorText = (error: ConfigErrors[keyof ConfigErrors], min?: number, max?: number) => {
    if (error === 'required') return globalize.translate('JellyboostArchiveCfgRequired');
    if (error === 'range') return globalize.translate('JellyboostArchiveCfgRange', min ?? 0, max ?? 0);
    if (error === 'pair') return globalize.translate('JellyboostArchiveCfgPair');
    return undefined;
};

interface Props {
    /** The saved configuration, as the server sent it. */
    raw: unknown
}

/** The `jellyboost-archive` configuration. */
export const SettingsSection: FC<Props> = ({ raw }) => {
    const { api } = useApi();
    const queryClient = useQueryClient();
    const saved = readConfig(raw);
    const [ form, setFormState ] = useState<ConfigForm>(() => toForm(saved));
    const [ restart, setRestart ] = useState(false);
    const [ touched, setTouched ] = useState(false);
    const errors = validate(form);
    const showErrors = touched ? errors : {};

    const setField = useCallback((update: Partial<ConfigForm>) => setFormState(prev => ({ ...prev, ...update })), []);
    const onText = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        setField({ [e.target.name]: e.target.value });
    }, [ setField ]);
    const onPolicyEnabled = useCallback((e: ChangeEvent<HTMLInputElement>) => setField({ PolicyEnabled: e.target.checked }), [ setField ]);
    const onEnabled = useCallback((e: ChangeEvent<HTMLInputElement>) => setField({ Enabled: e.target.checked }), [ setField ]);

    const save = useMutation({
        mutationFn: async () => {
            if (!api) throw new Error('No Api instance available');
            const configApi = getConfigurationApi(api);
            // the latest saved values, so that settings this page does not know about are kept
            const { data: latest } = await configApi.getNamedConfiguration({ key: CONFIG_KEY });
            const payload = toPayload(pascalKeys<Record<string, unknown>>(latest), form);
            await configApi.updateNamedConfiguration({ key: CONFIG_KEY, body: JSON.stringify(payload) });
            return needsRestart(readConfig(latest), form);
        },
        onSuccess: changed => {
            if (changed) setRestart(true);
            return queryClient.invalidateQueries({ queryKey: [ NAMED_CONFIGURATION_KEY, CONFIG_KEY ] });
        }
    });
    const { mutate } = save;
    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        setTouched(true);
        if (isValid(validate(form))) mutate();
    }, [ form, mutate ]);

    const pendingRestart = needsRestart(saved, form);

    return (
        <Box component='form' onSubmit={onSubmit} noValidate>
            <Stack spacing={2.5} sx={{ maxWidth: 640 }}>
                <Box>
                    <FormControlLabel
                        label={globalize.translate('JellyboostArchiveCfgEnabled')}
                        control={<Checkbox checked={form.Enabled} onChange={onEnabled} />}
                    />
                    <FormHelperText sx={{ ml: 4 }}>{globalize.translate('JellyboostArchiveCfgEnabledHelp')}</FormHelperText>
                </Box>
                <TextField
                    name='LtsRoot'
                    value={form.LtsRoot}
                    onChange={onText}
                    label={globalize.translate('JellyboostArchiveCfgLtsRoot')}
                    helperText={errorText(showErrors.LtsRoot) ?? globalize.translate('JellyboostArchiveCfgLtsRootHelp')}
                    error={!!showErrors.LtsRoot}
                    autoComplete='off'
                />
                {NUMBER_FIELDS.map(field => (
                    <TextField
                        key={field.key}
                        name={field.key}
                        type='number'
                        value={form[field.key]}
                        onChange={onText}
                        label={globalize.translate(field.label)}
                        helperText={errorText(showErrors[field.key], field.min, field.max) ?? globalize.translate(`${field.label}Help`)}
                        error={!!showErrors[field.key]}
                        slotProps={{ htmlInput: { min: field.min, max: field.max, step: 1 } }}
                    />
                ))}

                <Typography variant='h3' sx={{ pt: 1 }}>{globalize.translate('JellyboostArchivePolicySettings')}</Typography>
                <Box>
                    <FormControlLabel
                        label={globalize.translate('JellyboostArchiveCfgPolicyEnabled')}
                        control={<Checkbox checked={form.PolicyEnabled} onChange={onPolicyEnabled} />}
                    />
                    <FormHelperText sx={{ ml: 4 }}>{globalize.translate('JellyboostArchiveCfgPolicyEnabledHelp')}</FormHelperText>
                </Box>
                {POLICY_NUMBER_FIELDS.filter(field => field.key !== 'PolicyTargetFreePercent' || form.PolicyMode === 'untilFree').map(field => (
                    <TextField
                        key={field.key}
                        name={field.key}
                        type='number'
                        value={form[field.key]}
                        onChange={onText}
                        label={globalize.translate(field.label)}
                        helperText={errorText(showErrors[field.key], field.min, field.max) ?? globalize.translate(`${field.label}Help`)}
                        error={!!showErrors[field.key]}
                        slotProps={{ htmlInput: { min: field.min, max: field.max, step: 1 } }}
                    />
                ))}
                <TextField
                    select
                    name='PolicyMode'
                    value={form.PolicyMode}
                    onChange={onText}
                    label={globalize.translate('JellyboostArchivePolicyMode')}
                    helperText={globalize.translate('JellyboostArchivePolicyModeHelp')}
                >
                    <MenuItem value='all'>{globalize.translate('JellyboostArchivePolicyModeAll')}</MenuItem>
                    <MenuItem value='untilFree'>{globalize.translate('JellyboostArchivePolicyModeUntilFree')}</MenuItem>
                </TextField>

                {(pendingRestart || restart) && <Alert severity='warning'>{globalize.translate('JellyboostArchiveRestartRequired')}</Alert>}
                {save.isSuccess && <Alert severity='success'>{globalize.translate('SettingsSaved')}</Alert>}
                {save.isError && <Alert severity='error'>{save.error.message}</Alert>}
                <Box>
                    <Button type='submit' size='large' disabled={save.isPending}>{globalize.translate('Save')}</Button>
                </Box>
            </Stack>
        </Box>
    );
};
