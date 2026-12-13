import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormHelperText from '@mui/material/FormHelperText';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select, { type SelectChangeEvent } from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, useCallback, useMemo } from 'react';

import { LANGUAGE_OPTIONS } from 'apps/modern/features/preferences/constants/locales';
import globalize from 'lib/globalize';

import { baseLanguage, interfaceLanguageFor, libraryLanguageNames } from 'jellyboost/languages/settings';

import type { JellyboostLanguages } from './useJellyboostLanguages';

interface JellyboostLanguagePreferencesProps {
    languages: JellyboostLanguages
    /** The interface language of the form ('' is Auto). */
    interfaceLanguage: string
    /** Sets a field of the form; used for the interface language, which follows the metadata language. */
    onFieldChange: (field: { name: 'language', value: string }) => void
}

/**
 * JELLYBOOST: one language for the titles, the posters and the interface, and the languages understood
 * (the legacy display settings' section, for the modern layout). Hidden when the server is not a Jellyboost one.
 */
export function JellyboostLanguagePreferences({ languages, interfaceLanguage, onFieldChange }: Readonly<JellyboostLanguagePreferencesProps>) {
    const { cultures, saved, metadataLanguage, setMetadataLanguage, understood, setUnderstood } = languages;

    // the library default reads as the library language
    const languageOf = useCallback((value: string) => value || saved?.LibraryLanguages[0] || '', [ saved ]);

    const onMetadataLanguageChange = useCallback((e: SelectChangeEvent) => {
        const previous = baseLanguage(languageOf(metadataLanguage));
        const next = languageOf(e.target.value);
        setMetadataLanguage(e.target.value);
        // the interface of this device follows it, unless set to another language
        if (!interfaceLanguage || baseLanguage(interfaceLanguage) === previous) {
            const match = interfaceLanguageFor(next, LANGUAGE_OPTIONS.map(o => o.value));
            if (match) onFieldChange({ name: 'language', value: match });
        }
        const base = baseLanguage(next);
        if (base && !understood.includes(base) && cultures.some(c => c.TwoLetterISOLanguageName === base)) {
            setUnderstood([ ...understood, base ]);
        }
    }, [ cultures, interfaceLanguage, languageOf, metadataLanguage, onFieldChange, setMetadataLanguage, setUnderstood, understood ]);

    const onUnderstoodChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        const code = e.target.name;
        setUnderstood(e.target.checked ? [ ...understood, code ] : understood.filter(c => c !== code));
    }, [ setUnderstood, understood ]);

    // the ticked languages first, in the order they were saved
    const ordered = useMemo(() => {
        const ticked = new Set(saved?.UnderstoodLanguages ?? []);
        return [ ...cultures.filter(c => ticked.has(c.TwoLetterISOLanguageName)), ...cultures.filter(c => !ticked.has(c.TwoLetterISOLanguageName)) ];
    }, [ cultures, saved ]);

    if (!saved || !cultures.length) return null;

    return (
        <Stack spacing={3}>
            <FormControl fullWidth>
                <InputLabel id='jellyboost-metadata-language-label'>{globalize.translate('JellyboostLabelMetadataLanguage')}</InputLabel>
                <Select
                    aria-describedby='jellyboost-metadata-language-description'
                    labelId='jellyboost-metadata-language-label'
                    onChange={onMetadataLanguageChange}
                    value={metadataLanguage}
                    displayEmpty
                >
                    <MenuItem value=''>
                        {globalize.translate('JellyboostLibraryDefault', libraryLanguageNames(saved.LibraryLanguages, cultures))}
                    </MenuItem>
                    {cultures.map(c => (
                        <MenuItem key={c.TwoLetterISOLanguageName} value={c.TwoLetterISOLanguageName}>{c.DisplayName}</MenuItem>
                    ))}
                </Select>
                <FormHelperText id='jellyboost-metadata-language-description'>
                    {globalize.translate('JellyboostMetadataLanguageHelp')}
                </FormHelperText>
            </FormControl>

            <Box component='details'>
                <Box component='summary' sx={{ cursor: 'pointer', marginBottom: 1 }}>
                    {globalize.translate('JellyboostMoreLanguageOptions')}
                </Box>
                <Typography variant='h3' sx={{ marginBottom: 1 }}>{globalize.translate('JellyboostLabelUnderstoodLanguages')}</Typography>
                <FormGroup sx={{ maxHeight: '10.5em', overflowY: 'auto', flexWrap: 'nowrap', paddingX: 1 }}>
                    {ordered.map(c => (
                        <FormControlLabel
                            key={c.TwoLetterISOLanguageName}
                            control={
                                <Checkbox
                                    name={c.TwoLetterISOLanguageName}
                                    checked={understood.includes(c.TwoLetterISOLanguageName)}
                                    onChange={onUnderstoodChange}
                                />
                            }
                            label={c.DisplayName}
                        />
                    ))}
                </FormGroup>
                <FormHelperText>{globalize.translate('JellyboostUnderstoodLanguagesHelp')}</FormHelperText>
            </Box>
        </Stack>
    );
}
