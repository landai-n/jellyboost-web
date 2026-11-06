import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, type FormEvent, type MouseEvent, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { buildPatch, groupSettings, inputText, type SettingEdit, type SettingError } from 'jellyboost/grab/helpers';
import { useSaveGrabSettings } from 'jellyboost/grab/hooks';
import type { GrabSetting } from 'jellyboost/grab/types';

const GROUP_KEYS: Record<string, string> = {
    downloads: 'JellyboostGrabGroupDownloads',
    upgrades: 'JellyboostGrabGroupUpgrades',
    private: 'JellyboostGrabGroupPrivate',
    library: 'JellyboostGrabGroupLibrary'
};

const errorText = (error: SettingError | undefined, setting: GrabSetting) => {
    if (error === 'range') return globalize.translate('JellyboostGrabSettingRange', setting.min ?? '', setting.max ?? '');
    if (error === 'integer') return globalize.translate('JellyboostGrabSettingInteger');
    if (error === 'number') return globalize.translate('JellyboostGrabSettingNumber');
    return undefined;
};

interface FieldProps {
    setting: GrabSetting
    /** Undefined when not edited. */
    edit: SettingEdit | undefined
    error: SettingError | undefined
    onEdit: (key: string, edit: SettingEdit) => void
}

/** The saved value, the default when a reset is pending, or what was typed. */
const shownValue = (setting: GrabSetting, edit: SettingEdit | undefined) => edit === null ? setting.default : edit ?? setting.value;

const SettingField: FC<FieldProps> = ({ setting, edit, error, onEdit }) => {
    const value = shownValue(setting, edit);
    const onText = useCallback((e: ChangeEvent<HTMLInputElement>) => onEdit(setting.key, e.target.value), [ setting.key, onEdit ]);
    const onCheck = useCallback((e: ChangeEvent<HTMLInputElement>) => onEdit(setting.key, e.target.checked), [ setting.key, onEdit ]);
    const onReset = useCallback((e: MouseEvent) => {
        e.preventDefault();
        onEdit(setting.key, null);
    }, [ setting.key, onEdit ]);
    const resettable = setting.overridden && edit !== null;

    const reset = resettable && (
        <Link component='button' type='button' variant='body2' onClick={onReset} sx={{ ml: 1 }}>
            {globalize.translate('Reset')}
        </Link>
    );
    const help = (
        <>
            {errorText(error, setting) ?? setting.help}
            {reset}
        </>
    );

    if (setting.type === 'bool') {
        return (
            <Box>
                <FormControlLabel label={setting.label} control={<Checkbox checked={value === true} onChange={onCheck} />} />
                <FormHelperText sx={{ ml: 4 }}>{help}</FormHelperText>
            </Box>
        );
    }

    return (
        <TextField
            name={setting.key}
            type={setting.type === 'text' ? 'text' : 'number'}
            value={inputText(value)}
            onChange={onText}
            label={setting.unit ? `${setting.label} (${setting.unit})` : setting.label}
            helperText={help}
            error={!!error}
            slotProps={setting.type === 'text' ? undefined : {
                htmlInput: {
                    min: setting.min ?? undefined,
                    max: setting.max ?? undefined,
                    step: setting.type === 'int' ? 1 : 'any'
                }
            }}
        />
    );
};

/** The form of the grab settings, drawn from the list the server sends; one Save sends the changed keys only. */
export const SettingsForm: FC<{ settings: GrabSetting[] }> = ({ settings }) => {
    const [ edits, setEdits ] = useState<Record<string, SettingEdit>>({});
    const [ errors, setErrors ] = useState<Record<string, SettingError>>({});
    const save = useSaveGrabSettings();
    const { mutate } = save;

    const onEdit = useCallback((key: string, edit: SettingEdit) => {
        setEdits(prev => ({ ...prev, [key]: edit }));
        setErrors(prev => {
            if (!(key in prev)) return prev;
            const rest = { ...prev };
            delete rest[key];
            return rest;
        });
    }, []);

    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        const { patch, errors: found } = buildPatch(settings, edits);
        setErrors(found);
        if (Object.keys(found).length > 0 || Object.keys(patch).length === 0) return;
        mutate(patch, { onSuccess: () => setEdits({}) });
    }, [ settings, edits, mutate ]);

    return (
        <Box component='form' onSubmit={onSubmit} noValidate>
            <Stack spacing={4} sx={{ maxWidth: 640 }}>
                {groupSettings(settings).map(({ group, settings: inGroup }) => (
                    <Stack key={group} spacing={2.5}>
                        <Typography variant='h2'>{GROUP_KEYS[group] ? globalize.translate(GROUP_KEYS[group]) : group}</Typography>
                        {inGroup.map(setting => (
                            <SettingField key={setting.key} setting={setting} edit={edits[setting.key]} error={errors[setting.key]} onEdit={onEdit} />
                        ))}
                    </Stack>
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
