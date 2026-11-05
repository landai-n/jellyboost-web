import { getConfigurationApi } from '@jellyfin/sdk/lib/utils/api/configuration-api';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormHelperText from '@mui/material/FormHelperText';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { type FC, type FormEvent, useCallback, useState } from 'react';

import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import { QUERY_KEY as NAMED_CONFIGURATION_KEY, useNamedConfiguration } from 'hooks/useNamedConfiguration';
import { useUsers } from 'hooks/useUsers';
import globalize from 'lib/globalize';

import { discoverApi } from 'jellyboost/discover/client';
import {
    CONFIG_KEY,
    type ConfigForm,
    DEFAULT_CONFIG,
    GRAB_CONFIG_KEY,
    readGrabConfig,
    toGrabPayload,
    isUserAllowed,
    moveItem,
    pascalKeys,
    readConfig,
    toForm,
    toggleUser,
    toPayload
} from 'jellyboost/discover/config';
import type { EffectiveConfig, GrabConfiguration } from 'jellyboost/discover/types';

import { CheckInput, TextInput } from './FormFields';
import GrabSection from './GrabSection';
import { RowEditor, ServiceEditor, UserCheckbox } from './ListEditors';
import { Section, TestButton } from './Section';

type ServiceForm = ConfigForm['Services'][number];
type RowForm = ConfigForm['Rows'][number];

interface FormProps {
    initial: ConfigForm
    users: { Id?: string | null, Name?: string | null }[]
    defaultRows: EffectiveConfig['DefaultRows']
    initialGrab: GrabConfiguration
}

const DiscoverSettingsForm: FC<FormProps> = ({ initial, users, defaultRows, initialGrab }) => {
    const { api } = useApi();
    const queryClient = useQueryClient();
    const [ form, setFormState ] = useState<ConfigForm>(initial);
    const [ grab, setGrabState ] = useState<GrabConfiguration>(initialGrab);
    const setGrab = useCallback((update: Partial<GrabConfiguration>) => setGrabState(prev => ({ ...prev, ...update })), []);
    const setForm = useCallback((update: Partial<ConfigForm>) => setFormState(prev => ({ ...prev, ...update })), []);

    const updateService = useCallback((index: number, update: Partial<ServiceForm>) => {
        setFormState(prev => ({ ...prev, Services: prev.Services.map((s, i) => i === index ? { ...s, ...update } : s) }));
    }, []);
    const moveService = useCallback((index: number, delta: number) => {
        setFormState(prev => ({ ...prev, Services: moveItem(prev.Services, index, delta) }));
    }, []);
    const removeService = useCallback((index: number) => {
        setFormState(prev => ({ ...prev, Services: prev.Services.filter((_s, i) => i !== index) }));
    }, []);
    const addService = useCallback(() => {
        setFormState(prev => ({ ...prev, Services: [ ...prev.Services, { Enabled: true, Name: '', ProviderId: '' } ] }));
    }, []);

    const updateRow = useCallback((index: number, update: Partial<RowForm>) => {
        setFormState(prev => ({ ...prev, Rows: prev.Rows.map((r, i) => i === index ? { ...r, ...update } : r) }));
    }, []);
    const moveRow = useCallback((index: number, delta: number) => {
        setFormState(prev => ({ ...prev, Rows: moveItem(prev.Rows, index, delta) }));
    }, []);
    const removeRow = useCallback((index: number) => {
        setFormState(prev => ({ ...prev, Rows: prev.Rows.filter((_r, i) => i !== index) }));
    }, []);
    const serviceChoices = form.Services
        .filter(s => Number(s.ProviderId) > 0)
        .map(s => ({ id: s.ProviderId, name: s.Name || `#${s.ProviderId}` }));
    const firstService = serviceChoices[0]?.id ?? '';
    const addRow = useCallback(() => {
        setFormState(prev => ({
            ...prev,
            Rows: [ ...prev.Rows, { Enabled: true, Kind: 'new', MediaType: 'all', ProviderId: firstService } ]
        }));
    }, [ firstService ]);
    const resetRows = useCallback(() => {
        setFormState(prev => ({ ...prev, Rows: toForm(DEFAULT_CONFIG, [], defaultRows).Rows }));
    }, [ defaultRows ]);

    const toggleRequestUser = useCallback((id: string, checked: boolean) => {
        setFormState(prev => ({ ...prev, RequestUsers: toggleUser(prev.RequestUsers, id, checked) }));
    }, []);

    const save = useMutation({
        mutationFn: async () => {
            if (!api) throw new Error('No Api instance available');
            const configApi = getConfigurationApi(api);
            // the latest saved values, so that settings this page does not know about are kept
            const { data: latest } = await configApi.getNamedConfiguration({ key: CONFIG_KEY });
            const payload = toPayload(pascalKeys<Record<string, unknown>>(latest), form);
            await configApi.updateNamedConfiguration({ key: CONFIG_KEY, body: JSON.stringify(payload) });
            const { data: latestGrab } = await configApi.getNamedConfiguration({ key: GRAB_CONFIG_KEY });
            await configApi.updateNamedConfiguration({
                key: GRAB_CONFIG_KEY,
                body: JSON.stringify(toGrabPayload(pascalKeys<Record<string, unknown>>(latestGrab), grab))
            });
        },
        onSuccess: () => Promise.all([
            queryClient.invalidateQueries({ queryKey: [ NAMED_CONFIGURATION_KEY, CONFIG_KEY ] }),
            queryClient.invalidateQueries({ queryKey: [ NAMED_CONFIGURATION_KEY, GRAB_CONFIG_KEY ] })
        ])
    });
    const { mutate } = save;
    const onSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        mutate();
    }, [ mutate ]);

    const tmdbCredentials = useCallback(() => ({ apiKey: form.TmdbToken.trim() }), [ form.TmdbToken ]);

    return (
        <Box component='form' onSubmit={onSubmit}>
            <Stack spacing={4}>
                <Stack spacing={1}>
                    <Typography variant='h1'>{globalize.translate('JellyboostAdminDiscoverTitle')}</Typography>
                    <Typography>{globalize.translate('JellyboostAdminIntro')}</Typography>
                </Stack>

                <Section title={globalize.translate('JellyboostAdminTmdb')}>
                    <TextInput
                        field='TmdbToken'
                        value={form.TmdbToken}
                        onField={setForm}
                        type='password'
                        autoComplete='off'
                        label={globalize.translate('JellyboostAdminTmdbToken')}
                        helperText={globalize.translate('JellyboostAdminTmdbTokenHelp')}
                    />
                    <TextInput
                        field='MetadataLanguage'
                        value={form.MetadataLanguage}
                        onField={setForm}
                        label={globalize.translate('JellyboostAdminLanguage')}
                        helperText={globalize.translate('JellyboostAdminLanguageHelp')}
                    />
                    <TestButton service='tmdb' label={globalize.translate('JellyboostAdminTest')} credentials={tmdbCredentials} />
                </Section>

                <GrabSection form={grab} onChange={setGrab} />

                <Section title={globalize.translate('JellyboostAdminWho')}>
                    <Stack direction='row' useFlexGap sx={{ flexWrap: 'wrap', columnGap: 3 }}>
                        {users.filter(u => u.Id).map(user => (
                            <UserCheckbox
                                key={user.Id}
                                id={user.Id!}
                                name={user.Name ?? user.Id!}
                                checked={isUserAllowed(form.RequestUsers, user.Id!)}
                                onToggle={toggleRequestUser}
                            />
                        ))}
                    </Stack>
                    <FormHelperText>{globalize.translate('JellyboostAdminWhoHelp')}</FormHelperText>
                </Section>

                <Section title={globalize.translate('JellyboostAdminDiscovery')}>
                    <TextInput
                        field='Region'
                        value={form.Region}
                        onField={setForm}
                        label={globalize.translate('JellyboostAdminRegion')}
                        helperText={globalize.translate('JellyboostAdminRegionHelp')}
                        slotProps={{ htmlInput: { maxLength: 2 } }}
                    />
                    <TextInput
                        field='NewReleaseDays'
                        value={form.NewReleaseDays}
                        onField={setForm}
                        type='number'
                        label={globalize.translate('JellyboostAdminNewDays')}
                        slotProps={{ htmlInput: { min: 1 } }}
                    />
                    <TextInput
                        field='RecentlyAddedDays'
                        value={form.RecentlyAddedDays}
                        onField={setForm}
                        type='number'
                        label={globalize.translate('JellyboostAdminRecentDays')}
                        slotProps={{ htmlInput: { min: 1 } }}
                    />
                    <TextInput
                        field='MinVoteCount'
                        value={form.MinVoteCount}
                        onField={setForm}
                        type='number'
                        label={globalize.translate('JellyboostAdminMinVotes')}
                        slotProps={{ htmlInput: { min: 0 } }}
                    />
                    <CheckInput
                        field='ShowOnHome'
                        checked={form.ShowOnHome}
                        onField={setForm}
                        label={globalize.translate('JellyboostAdminShowOnHome')}
                    />
                    <TextInput
                        field='HomePosition'
                        value={form.HomePosition}
                        onField={setForm}
                        type='number'
                        label={globalize.translate('JellyboostAdminHomePosition')}
                        helperText={globalize.translate('JellyboostAdminHomePositionHelp')}
                        slotProps={{ htmlInput: { min: -1 } }}
                    />
                    <CheckInput
                        field='RecommendationsOnHome'
                        checked={form.RecommendationsOnHome}
                        onField={setForm}
                        label={globalize.translate('JellyboostAdminRecoHome')}
                        help={globalize.translate('JellyboostAdminRecoHomeHelp')}
                    />
                    <CheckInput
                        field='RecommendationsInDiscover'
                        checked={form.RecommendationsInDiscover}
                        onField={setForm}
                        label={globalize.translate('JellyboostAdminRecoDiscover')}
                        help={globalize.translate('JellyboostAdminRecoDiscoverHelp')}
                    />
                </Section>

                <Section title={globalize.translate('JellyboostAdminServices')}>
                    <Table size='small'>
                        <TableHead>
                            <TableRow>
                                <TableCell>{globalize.translate('JellyboostAdminOn')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostAdminName')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostAdminProviderId')}</TableCell>
                                <TableCell />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {form.Services.map((service, i) => (
                                <ServiceEditor
                                    // rows are edited in place and reordered by index
                                    // eslint-disable-next-line react/no-array-index-key
                                    key={i}
                                    index={i}
                                    value={service}
                                    onChange={updateService}
                                    onMove={moveService}
                                    onRemove={removeService}
                                />
                            ))}
                        </TableBody>
                    </Table>
                    <Box>
                        <Button onClick={addService}>{globalize.translate('JellyboostAdminAddService')}</Button>
                    </Box>
                    <FormHelperText>{globalize.translate('JellyboostAdminServicesHelp')}</FormHelperText>
                </Section>

                <Section title={globalize.translate('JellyboostAdminRows')}>
                    <Table size='small'>
                        <TableHead>
                            <TableRow>
                                <TableCell>{globalize.translate('JellyboostAdminOn')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostAdminKind')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostAdminService')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostAdminMediaType')}</TableCell>
                                <TableCell />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {form.Rows.map((row, i) => (
                                <RowEditor
                                    // eslint-disable-next-line react/no-array-index-key
                                    key={i}
                                    index={i}
                                    value={row}
                                    services={serviceChoices}
                                    onChange={updateRow}
                                    onMove={moveRow}
                                    onRemove={removeRow}
                                />
                            ))}
                        </TableBody>
                    </Table>
                    <Stack direction='row' spacing={1}>
                        <Button onClick={addRow}>{globalize.translate('JellyboostAdminAddRow')}</Button>
                        <Button onClick={resetRows}>{globalize.translate('JellyboostAdminResetRows')}</Button>
                    </Stack>
                    <FormHelperText>{globalize.translate('JellyboostAdminRowsHelp')}</FormHelperText>
                </Section>

                {save.isSuccess && <Alert severity='success'>{globalize.translate('SettingsSaved')}</Alert>}
                {save.isError && <Alert severity='error'>{save.error.message}</Alert>}
                <Box>
                    <Button type='submit' size='large' disabled={save.isPending}>{globalize.translate('Save')}</Button>
                </Box>
            </Stack>
        </Box>
    );
};

/** Dashboard > Jellyboost > Discover: the `jellyboost-discover` configuration. */
const DiscoverSettingsPage: FC = () => {
    const { data: rawConfig, isPending: isConfigPending, isError: isConfigError } = useNamedConfiguration(CONFIG_KEY);
    const { data: rawGrab, isPending: isGrabPending } = useNamedConfiguration(GRAB_CONFIG_KEY);
    const { data: users, isPending: isUsersPending } = useUsers();
    const { data: effective, isPending: isEffectivePending, isError: isEffectiveError } = useQuery({
        queryKey: [ 'JellyboostDiscover', 'effective' ],
        queryFn: () => discoverApi.effective(),
        // the form is built from it once: do not refetch behind the admin's back
        staleTime: Infinity,
        gcTime: 0
    });

    if (isConfigPending || isGrabPending || isUsersPending || isEffectivePending) return <Loading />;

    const content = isConfigError || isEffectiveError ? (
        <Alert severity='error'>{globalize.translate('JellyboostError', CONFIG_KEY)}</Alert>
    ) : (
        <DiscoverSettingsForm
            initial={toForm(readConfig(rawConfig), effective.Services, effective.Rows)}
            users={users ?? []}
            defaultRows={effective.DefaultRows}
            initialGrab={readGrabConfig(rawGrab)}
        />
    );

    return (
        <Page
            id='jellyboostDiscoverSettingsPage'
            title={globalize.translate('JellyboostAdminDiscoverTitle')}
            className='mainAnimatedPage type-interior'
        >
            <Box className='content-primary'>{content}</Box>
        </Page>
    );
};

export default DiscoverSettingsPage;
