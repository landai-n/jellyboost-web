import Checkbox from '@mui/material/Checkbox';
import MenuItem from '@mui/material/MenuItem';
import TableCell from '@mui/material/TableCell';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import React, { type ChangeEvent, type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import { ROW_KINDS, ROW_MEDIA_TYPES, type ConfigForm } from 'jellyboost/discover/config';

import { RowActions } from './FormFields';

type ServiceForm = ConfigForm['Services'][number];
type RowForm = ConfigForm['Rows'][number];

const KIND_KEYS = {
    top10: 'JellyboostAdminKindTop10',
    new: 'JellyboostAdminKindNew',
    recent: 'JellyboostAdminKindRecent',
    popular: 'JellyboostAdminKindPopular'
} as const;

const TYPE_KEYS = {
    all: 'JellyboostAdminTypeAll',
    movie: 'JellyboostMovies',
    tv: 'JellyboostSeries'
} as const;

interface EditorProps<T> {
    index: number
    value: T
    onChange: (index: number, update: Partial<T>) => void
    onMove: (index: number, delta: number) => void
    onRemove: (index: number) => void
}

/** One streaming service: on/off, name, TMDB provider id. */
export const ServiceEditor: FC<EditorProps<ServiceForm>> = ({ index, value, onChange, onMove, onRemove }) => {
    const onEnabled = useCallback((e: ChangeEvent<HTMLInputElement>) => onChange(index, { Enabled: e.target.checked }), [ index, onChange ]);
    const onName = useCallback((e: ChangeEvent<HTMLInputElement>) => onChange(index, { Name: e.target.value }), [ index, onChange ]);
    const onProvider = useCallback((e: ChangeEvent<HTMLInputElement>) => onChange(index, { ProviderId: e.target.value }), [ index, onChange ]);

    return (
        <TableRow>
            <TableCell padding='checkbox'>
                <Checkbox checked={value.Enabled} onChange={onEnabled} />
            </TableCell>
            <TableCell>
                <TextField size='small' fullWidth value={value.Name} onChange={onName} />
            </TableCell>
            <TableCell>
                <TextField
                    size='small'
                    type='number'
                    fullWidth
                    value={value.ProviderId}
                    onChange={onProvider}
                    slotProps={{ htmlInput: { min: 1 } }}
                />
            </TableCell>
            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                <RowActions index={index} onMove={onMove} onRemove={onRemove} />
            </TableCell>
        </TableRow>
    );
};

interface RowEditorProps extends EditorProps<RowForm> {
    services: { id: string, name: string }[]
}

/** One row of a service tab: on/off, kind, service, movies and/or series. */
export const RowEditor: FC<RowEditorProps> = ({ index, value, services, onChange, onMove, onRemove }) => {
    const onEnabled = useCallback((e: ChangeEvent<HTMLInputElement>) => onChange(index, { Enabled: e.target.checked }), [ index, onChange ]);
    const onKind = useCallback((e: ChangeEvent<HTMLInputElement>) => onChange(index, { Kind: e.target.value as RowForm['Kind'] }), [ index, onChange ]);
    const onService = useCallback((e: ChangeEvent<HTMLInputElement>) => onChange(index, { ProviderId: e.target.value }), [ index, onChange ]);
    const onType = useCallback((e: ChangeEvent<HTMLInputElement>) => onChange(index, { MediaType: e.target.value as RowForm['MediaType'] }), [ index, onChange ]);

    return (
        <TableRow>
            <TableCell padding='checkbox'>
                <Checkbox checked={value.Enabled} onChange={onEnabled} />
            </TableCell>
            <TableCell>
                <TextField select size='small' fullWidth value={value.Kind} onChange={onKind}>
                    {ROW_KINDS.map(k => <MenuItem key={k} value={k}>{globalize.translate(KIND_KEYS[k])}</MenuItem>)}
                </TextField>
            </TableCell>
            <TableCell>
                <TextField select size='small' fullWidth value={value.ProviderId} onChange={onService}>
                    {services.map(s => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
                </TextField>
            </TableCell>
            <TableCell>
                <TextField select size='small' fullWidth value={value.MediaType} onChange={onType}>
                    {ROW_MEDIA_TYPES.map(m => <MenuItem key={m} value={m}>{globalize.translate(TYPE_KEYS[m])}</MenuItem>)}
                </TextField>
            </TableCell>
            <TableCell sx={{ whiteSpace: 'nowrap' }}>
                <RowActions index={index} onMove={onMove} onRemove={onRemove} />
            </TableCell>
        </TableRow>
    );
};

interface UserCheckboxProps {
    id: string
    name: string
    checked: boolean
    onToggle: (id: string, checked: boolean) => void
}

/** Whether a Jellyfin user may request. */
export const UserCheckbox: FC<UserCheckboxProps> = ({ id, name, checked, onToggle }) => {
    const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => onToggle(id, e.target.checked), [ id, onToggle ]);

    return (
        <label>
            <Checkbox checked={checked} onChange={onChange} />
            {name}
        </label>
    );
};
