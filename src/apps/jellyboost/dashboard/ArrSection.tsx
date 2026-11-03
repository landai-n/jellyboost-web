import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import React, { type ChangeEvent, type FC, useCallback, useEffect, useState } from 'react';

import globalize from 'lib/globalize';

import { RADARR_AVAILABILITIES, type ConfigForm } from 'jellyboost/discover/config';
import { discoverApi } from 'jellyboost/discover/client';
import type { ArrOptions, ArrService } from 'jellyboost/discover/types';

import { NumberSelect, type OnField, TextInput } from './FormFields';
import { Section, TestButton } from './Section';

const AVAILABILITY_KEYS = {
    announced: 'JellyboostAdminAvailAnnounced',
    inCinemas: 'JellyboostAdminAvailInCinemas',
    released: 'JellyboostAdminAvailReleased'
} as const;

interface ArrSectionProps {
    kind: 'Radarr' | 'Sonarr'
    form: ConfigForm
    onField: OnField
}

/** The fields of one of the two services in the form, and the labels that go with them. */
const ARR = {
    Radarr: {
        service: 'radarr',
        url: 'RadarrUrl',
        key: 'RadarrApiKey',
        profile: 'RadarrQualityProfileId',
        root: 'RadarrRootFolder',
        labels: {
            title: 'JellyboostAdminRadarr',
            url: 'JellyboostAdminRadarrUrl',
            urlHelp: 'JellyboostAdminRadarrUrlHelp',
            key: 'JellyboostAdminRadarrKey',
            keyHelp: 'JellyboostAdminRadarrKeyHelp',
            profile: 'JellyboostAdminProfileMovies'
        }
    },
    Sonarr: {
        service: 'sonarr',
        url: 'SonarrUrl',
        key: 'SonarrApiKey',
        profile: 'SonarrQualityProfileId',
        root: 'SonarrRootFolder',
        labels: {
            title: 'JellyboostAdminSonarr',
            url: 'JellyboostAdminSonarrUrl',
            urlHelp: 'JellyboostAdminSonarrUrlHelp',
            key: 'JellyboostAdminSonarrKey',
            keyHelp: 'JellyboostAdminSonarrKeyHelp',
            profile: 'JellyboostAdminProfileSeries'
        }
    }
} as const;

/** URL, API key, quality profile and root folder of Radarr or Sonarr. */
const ArrSection: FC<ArrSectionProps> = ({ kind, form, onField }) => {
    const arr = ARR[kind];
    const service: ArrService = arr.service;
    const urlValue = form[arr.url];
    const keyValue = form[arr.key];
    const url = urlValue.trim();
    const apiKey = keyValue.trim();
    const profile = form[arr.profile];
    const root = form[arr.root];
    const [ options, setOptions ] = useState<ArrOptions | null>(null);

    const loadOptions = useCallback(async () => {
        if (!url || !apiKey) return;
        setOptions(await discoverApi.arrOptions(service, { url, apiKey }));
    }, [ service, url, apiKey ]);

    // the profiles and folders are listed on load when the connection is already saved
    useEffect(() => {
        loadOptions().catch(() => undefined);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const credentials = useCallback(() => ({ url, apiKey }), [ url, apiKey ]);
    const rootField = arr.root;
    const onRoot = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        onField({ [rootField]: e.target.value });
    }, [ rootField, onField ]);

    // the saved choice stays selectable even when it is not offered (yet)
    const savedProfile = profile ? [ { id: profile, name: globalize.translate('JellyboostAdminProfileNumber', profile) } ] : [];
    const profiles = options?.profiles ?? savedProfile;
    const roots = options?.rootFolders ?? (root ? [ root ] : []);
    const toLoad = options ? undefined : globalize.translate('JellyboostAdminTestToLoad');

    return (
        <Section title={globalize.translate(arr.labels.title)}>
            <TextInput
                field={arr.url}
                value={urlValue}
                onField={onField}
                label={globalize.translate(arr.labels.url)}
                helperText={globalize.translate(arr.labels.urlHelp)}
            />
            <TextInput
                field={arr.key}
                value={keyValue}
                onField={onField}
                type='password'
                autoComplete='off'
                label={globalize.translate(arr.labels.key)}
                helperText={globalize.translate(arr.labels.keyHelp)}
            />
            <TestButton
                service={service}
                label={globalize.translate('JellyboostAdminTestLoad')}
                credentials={credentials}
                onTested={loadOptions}
            />
            <NumberSelect
                field={arr.profile}
                value={profile || 0}
                onField={onField}
                label={globalize.translate(arr.labels.profile)}
                help={profile ? undefined : toLoad}
            >
                <MenuItem value={0}>{globalize.translate('JellyboostAdminChoose')}</MenuItem>
                {profiles.map(p => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
            </NumberSelect>
            <TextField
                select
                label={globalize.translate('JellyboostAdminRootFolder')}
                value={root}
                onChange={onRoot}
                helperText={root ? undefined : toLoad}
            >
                <MenuItem value=''>{globalize.translate('JellyboostAdminChoose')}</MenuItem>
                {roots.map(r => <MenuItem key={r} value={r}>{r}</MenuItem>)}
            </TextField>
            {kind === 'Radarr' && (
                <TextInput
                    select
                    field='RadarrMinimumAvailability'
                    value={form.RadarrMinimumAvailability}
                    onField={onField}
                    label={globalize.translate('JellyboostAdminAvailability')}
                >
                    {RADARR_AVAILABILITIES.map(a => (
                        <MenuItem key={a} value={a}>{globalize.translate(AVAILABILITY_KEYS[a])}</MenuItem>
                    ))}
                </TextInput>
            )}
        </Section>
    );
};

export default ArrSection;
