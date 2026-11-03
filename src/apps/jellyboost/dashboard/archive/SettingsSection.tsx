import { getConfigurationApi } from '@jellyfin/sdk/lib/utils/api/configuration-api';
import Close from '@mui/icons-material/Close';
import ExpandMore from '@mui/icons-material/ExpandMore';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { type ChangeEvent, type FC, type FormEvent, useCallback, useState } from 'react';

import { useApi } from 'hooks/useApi';
import { QUERY_KEY as NAMED_CONFIGURATION_KEY } from 'hooks/useNamedConfiguration';
import globalize from 'lib/globalize';

import {
    cleanRoots,
    CONFIG_KEY,
    type ConfigErrors,
    type ConfigForm,
    isValid,
    needsRestart,
    NUMBER_FIELDS,
    readConfig,
    toForm,
    toPayload,
    validate
} from 'jellyboost/archive/config';
import { pascalKeys } from 'jellyboost/discover/config';

import { MigrationPanel } from './MigrationPanel';

const errorText = (error: ConfigErrors[keyof ConfigErrors], min?: number, max?: number) => {
    if (error === 'required') return globalize.translate('JellyboostArchiveCfgRequired');
    if (error === 'range') return globalize.translate('JellyboostArchiveCfgRange', min ?? 0, max ?? 0);
    if (error === 'pair') return globalize.translate('JellyboostArchiveCfgPair');
    return undefined;
};

interface RootRowProps {
    index: number
    value: string
    onChange: (index: number, value: string) => void
    onRemove: (index: number) => void
}

const RootRow: FC<RootRowProps> = ({ index, value, onChange, onRemove }) => {
    const change = useCallback((e: ChangeEvent<HTMLInputElement>) => onChange(index, e.target.value), [ index, onChange ]);
    const remove = useCallback(() => onRemove(index), [ index, onRemove ]);
    return (
        <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
            <TextField fullWidth size='small' value={value} onChange={change} autoComplete='off' placeholder='/media/archived/movies' />
            <IconButton aria-label={globalize.translate('JellyboostArchiveRemoveRoot')} onClick={remove}>
                <Close fontSize='small' />
            </IconButton>
        </Stack>
    );
};

interface Props {
    archiveEnabled: boolean
    /** The saved configuration, as the server sent it. */
    raw: unknown
}

/** The `jellyboost-archive` configuration. */
export const SettingsSection: FC<Props> = ({ raw, archiveEnabled }) => {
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
    const onRootChange = useCallback((index: number, value: string) => {
        setFormState(prev => ({ ...prev, ArchiverrStubRoots: prev.ArchiverrStubRoots.map((r, i) => i === index ? value : r) }));
    }, []);
    const onRootRemove = useCallback((index: number) => {
        setFormState(prev => ({ ...prev, ArchiverrStubRoots: prev.ArchiverrStubRoots.filter((_r, i) => i !== index) }));
    }, []);
    const onRootAdd = useCallback(() => {
        setFormState(prev => ({ ...prev, ArchiverrStubRoots: [ ...prev.ArchiverrStubRoots, '' ] }));
    }, []);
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

    // the server migrates from what is saved: unsaved changes to these two settings would be ignored
    const migrationDirty = form.ArchiverrDatabasePath.trim() !== (saved.ArchiverrDatabasePath ?? '').trim()
        || cleanRoots(form.ArchiverrStubRoots).join('\n') !== cleanRoots(saved.ArchiverrStubRoots ?? []).join('\n');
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

                <Accordion variant='outlined' disableGutters>
                    <AccordionSummary expandIcon={<ExpandMore />}>
                        <Typography sx={{ fontWeight: 600 }}>{globalize.translate('JellyboostArchiveMigration')}</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                        <Stack spacing={2}>
                            <Typography variant='body2' color='text.secondary'>{globalize.translate('JellyboostArchiveMigrationHelp')}</Typography>
                            <TextField
                                name='ArchiverrDatabasePath'
                                value={form.ArchiverrDatabasePath}
                                onChange={onText}
                                label={globalize.translate('JellyboostArchiveArchiverrDb')}
                                helperText={globalize.translate('JellyboostArchiveArchiverrDbHelp')}
                                autoComplete='off'
                            />
                            <Stack spacing={1}>
                                <Typography variant='subtitle2' sx={{ fontWeight: 600 }}>{globalize.translate('JellyboostArchiveArchiverrRoots')}</Typography>
                                {form.ArchiverrStubRoots.map((root, i) => (
                                    // rows are edited in place, by index
                                    // eslint-disable-next-line react/no-array-index-key
                                    <RootRow key={i} index={i} value={root} onChange={onRootChange} onRemove={onRootRemove} />
                                ))}
                                <Box>
                                    <Button onClick={onRootAdd}>{globalize.translate('JellyboostArchiveAddRoot')}</Button>
                                </Box>
                                <FormHelperText>{globalize.translate('JellyboostArchiveArchiverrRootsHelp')}</FormHelperText>
                            </Stack>
                            <MigrationPanel archiveEnabled={archiveEnabled} savedDatabasePath={saved.ArchiverrDatabasePath} dirty={migrationDirty} />
                        </Stack>
                    </AccordionDetails>
                </Accordion>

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
