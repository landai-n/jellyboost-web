import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { getLibraryApi } from '@jellyfin/sdk/lib/utils/api/library-api';
import Alert from '@mui/material/Alert';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import React, { type FC, type SyntheticEvent, useCallback, useEffect, useState } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import { allowedActions, needsConfirmation } from 'jellyboost/archive/helpers';
import { useItemTier, useMoveItem } from 'jellyboost/archive/hooks';
import { formatBytes } from 'jellyboost/discover/format';

import { tierLabel, tierTone } from './labels';

interface PickerItem {
    id: string
    label: string
    type: string
}

const TYPE_KEYS: Record<string, string> = {
    Movie: 'JellyboostMovie',
    Series: 'JellyboostArchiveTypeSeries',
    Season: 'JellyboostArchiveTypeSeason'
};

function pickerLabel(item: { Type?: string | null, Name?: string | null, SeriesName?: string | null, ProductionYear?: number | null }): string {
    if (item.Type === 'Season') return [ item.SeriesName, item.Name ].filter(Boolean).join(' – ');
    const year = item.ProductionYear ? ` (${item.ProductionYear})` : '';
    return (item.Name ?? '') + year;
}

function useDebounced<T>(value: T, ms: number): T {
    const [ debounced, setDebounced ] = useState(value);
    useEffect(() => {
        const timer = setTimeout(() => setDebounced(value), ms);
        return () => clearTimeout(timer);
    }, [ value, ms ]);
    return debounced;
}

const getOptionLabel = (option: PickerItem) => option.label;
const isSame = (a: PickerItem, b: PickerItem) => a.id === b.id;
const keepAll = (options: PickerItem[]) => options;

/** Movies, series and seasons by name, to look at their tier and move them by hand. */
export const ItemActionsSection: FC = () => {
    const { api, user } = useApi();
    const [ input, setInput ] = useState('');
    const [ selected, setSelected ] = useState<PickerItem | null>(null);
    const term = useDebounced(input.trim(), 300);

    const search = useQuery({
        queryKey: [ 'JellyboostArchive', 'search', term ],
        queryFn: async ({ signal }): Promise<PickerItem[]> => {
            const { data } = await getLibraryApi(api!).getItems({
                userId: user?.Id,
                searchTerm: term,
                includeItemTypes: [ BaseItemKind.Movie, BaseItemKind.Series, BaseItemKind.Season ],
                recursive: true,
                limit: 20
            }, { signal });
            return (data.Items ?? []).filter(i => i.Id).map(i => ({
                id: i.Id!,
                type: i.Type ?? '',
                label: pickerLabel(i)
            }));
        },
        enabled: !!api && term.length >= 2
    });

    const tier = useItemTier(selected?.id ?? null);
    const move = useMoveItem();
    const { mutate } = move;

    const onInput = useCallback((_e: SyntheticEvent, value: string) => setInput(value), []);
    const onSelect = useCallback((_e: SyntheticEvent, value: PickerItem | null) => {
        setSelected(value);
        move.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset is stable enough; depending on `move` would loop the callback
    }, []);
    const [ pending, setPending ] = useState<'archive' | 'restore' | null>(null);
    const fileCount = tier.data?.files.length ?? 0;
    const totalBytes = tier.data?.files.reduce((sum, f) => sum + f.bytes, 0) ?? 0;
    const ask = useCallback((kind: 'archive' | 'restore') => {
        if (!selected) return;
        // a whole series (or a big season) moves a lot: ask first
        if (needsConfirmation(selected.type, fileCount)) setPending(kind);
        else mutate({ itemId: selected.id, kind });
    }, [ selected, fileCount, mutate ]);
    const onArchive = useCallback(() => ask('archive'), [ ask ]);
    const onRestore = useCallback(() => ask('restore'), [ ask ]);
    const onCancelConfirm = useCallback(() => setPending(null), []);
    const onConfirm = useCallback(() => {
        if (selected && pending) mutate({ itemId: selected.id, kind: pending });
        setPending(null);
    }, [ selected, pending, mutate ]);
    const renderOption = useCallback((props: React.HTMLAttributes<HTMLLIElement> & { key?: string }, option: PickerItem) => {
        const { key, ...rest } = props;
        return (
            <li key={key} {...rest}>
                <Stack direction='row' spacing={1} sx={{ alignItems: 'center', width: '100%' }}>
                    <Typography sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{option.label}</Typography>
                    <Chip size='small' variant='outlined' label={TYPE_KEYS[option.type] ? globalize.translate(TYPE_KEYS[option.type]) : option.type} />
                </Stack>
            </li>
        );
    }, []);
    const renderInput = useCallback((params: React.ComponentProps<typeof TextField>) => (
        <TextField {...params} label={globalize.translate('JellyboostArchivePickerLabel')} placeholder={globalize.translate('JellyboostArchivePickerHint')} />
    ), []);

    const confirmKey = pending === 'restore' ? 'JellyboostArchiveConfirmRestore' : 'JellyboostArchiveConfirmArchive';
    const allowed = allowedActions(tier.data?.summary ?? '');
    const result = move.data;

    return (
        <Stack spacing={2.5} sx={{ maxWidth: 760 }}>
            <Autocomplete<PickerItem>
                options={search.data ?? []}
                value={selected}
                onChange={onSelect}
                inputValue={input}
                onInputChange={onInput}
                getOptionLabel={getOptionLabel}
                isOptionEqualToValue={isSame}
                filterOptions={keepAll}
                loading={search.isFetching}
                loadingText={globalize.translate('JellyboostLoadMore')}
                noOptionsText={term.length < 2 ? globalize.translate('JellyboostArchivePickerHint') : globalize.translate('JellyboostArchiveNoItems')}
                renderOption={renderOption}
                renderInput={renderInput}
            />

            {selected && (
                <Stack spacing={2}>
                    {tier.isError && <Alert severity='error'>{tier.error.message}</Alert>}
                    {tier.data && (
                        <>
                            <Stack direction='row' spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
                                <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{selected.label}</Typography>
                                <Chip color={tierTone(tier.data.summary)} variant='outlined' label={tierLabel(tier.data.summary)} />
                                <Typography variant='body2' color='text.secondary'>
                                    {globalize.translate('JellyboostArchiveFileCount', tier.data.files.length)}
                                </Typography>
                            </Stack>
                            <TableContainer sx={{ maxHeight: 280 }}>
                                <Table size='small' stickyHeader>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>{globalize.translate('LabelTitle')}</TableCell>
                                            <TableCell>{globalize.translate('JellyboostArchiveColTier')}</TableCell>
                                            <TableCell align='right'>{globalize.translate('JellyboostArchiveColSize')}</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {tier.data.files.map(file => (
                                            <TableRow key={file.fileId}>
                                                <TableCell sx={{ overflowWrap: 'anywhere' }}>{file.title}</TableCell>
                                                <TableCell>
                                                    {tierLabel(file.tier)}
                                                    {file.servedFromLts && ` · ${globalize.translate('JellyboostArchiveServedFromLts')}`}
                                                </TableCell>
                                                <TableCell align='right'>{file.bytes > 0 ? formatBytes(file.bytes) : '–'}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </>
                    )}
                    <Box>
                        <Stack direction='row' spacing={1.5}>
                            <Button variant='contained' disabled={!allowed.archive || move.isPending} onClick={onArchive}>
                                {globalize.translate('JellyboostArchiveArchive')}
                            </Button>
                            <Button variant='outlined' disabled={!allowed.restore || move.isPending} onClick={onRestore}>
                                {globalize.translate('JellyboostArchiveRestore')}
                            </Button>
                        </Stack>
                    </Box>
                    {move.isError && <Alert severity='error'>{move.error.message}</Alert>}
                    {result && (
                        <Alert severity={result.queued + result.merged + result.cancelled > 0 ? 'success' : 'info'}>
                            {globalize.translate('JellyboostArchiveResult', result.files, result.queued, result.merged, result.alreadyDone, result.cancelled)}
                        </Alert>
                    )}
                </Stack>
            )}
            <Dialog open={pending !== null} onClose={onCancelConfirm}>
                <DialogTitle>{globalize.translate('JellyboostArchiveConfirmTitle')}</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {globalize.translate(confirmKey, selected?.label ?? '', fileCount, formatBytes(totalBytes))}
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onCancelConfirm}>{globalize.translate('ButtonCancel')}</Button>
                    <Button onClick={onConfirm}>
                        {globalize.translate(pending === 'restore' ? 'JellyboostArchiveRestore' : 'JellyboostArchiveArchive')}
                    </Button>
                </DialogActions>
            </Dialog>
        </Stack>
    );
};
