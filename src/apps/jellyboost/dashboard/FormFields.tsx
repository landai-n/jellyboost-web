import ArrowDownward from '@mui/icons-material/ArrowDownward';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import Close from '@mui/icons-material/Close';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import IconButton from '@mui/material/IconButton';
import TextField, { type TextFieldProps } from '@mui/material/TextField';
import React, { type ChangeEvent, type FC, type ReactNode, useCallback } from 'react';

import globalize from 'lib/globalize';

import type { ConfigForm } from 'jellyboost/discover/config';

/** Applies a partial change to the form. */
export type OnField = (update: Partial<ConfigForm>) => void;

type FieldOf<T> = { [K in keyof ConfigForm]: ConfigForm[K] extends T ? K : never }[keyof ConfigForm];

type TextInputProps = Omit<TextFieldProps, 'onChange' | 'value'> & {
    field: FieldOf<string>
    value: string
    onField: OnField
};

/** A text, password or number input bound to a string field of the form. */
export const TextInput: FC<TextInputProps> = ({ field, value, onField, ...props }) => {
    const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        onField({ [field]: e.target.value });
    }, [ field, onField ]);

    return <TextField {...props} value={value} onChange={onChange} />;
};

interface CheckInputProps {
    field: FieldOf<boolean>
    checked: boolean
    label: string
    help?: string
    onField: OnField
}

/** A checkbox bound to a boolean field of the form, with an optional description. */
export const CheckInput: FC<CheckInputProps> = ({ field, checked, label, help, onField }) => {
    const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        onField({ [field]: e.target.checked });
    }, [ field, onField ]);

    return (
        <Box>
            <FormControlLabel label={label} control={<Checkbox checked={checked} onChange={onChange} />} />
            {help && <FormHelperText sx={{ ml: 4 }}>{help}</FormHelperText>}
        </Box>
    );
};

interface NumberSelectProps {
    field: 'RadarrQualityProfileId' | 'SonarrQualityProfileId'
    value: number
    label: string
    help?: string
    onField: OnField
    children: ReactNode
}

/** A select whose value is a number (a quality profile id). */
export const NumberSelect: FC<NumberSelectProps> = ({ field, value, label, help, onField, children }) => {
    const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        onField({ [field]: Number(e.target.value) });
    }, [ field, onField ]);

    return (
        <TextField select label={label} value={value} onChange={onChange} helperText={help}>
            {children}
        </TextField>
    );
};

interface RowActionsProps {
    index: number
    onMove: (index: number, delta: number) => void
    onRemove: (index: number) => void
}

/** Up, down and remove buttons of an editable table row. */
export const RowActions: FC<RowActionsProps> = ({ index, onMove, onRemove }) => {
    const up = useCallback(() => onMove(index, -1), [ index, onMove ]);
    const down = useCallback(() => onMove(index, 1), [ index, onMove ]);
    const remove = useCallback(() => onRemove(index), [ index, onRemove ]);

    return (
        <>
            <IconButton aria-label={globalize.translate('JellyboostAdminMoveUp')} onClick={up}>
                <ArrowUpward fontSize='small' />
            </IconButton>
            <IconButton aria-label={globalize.translate('JellyboostAdminMoveDown')} onClick={down}>
                <ArrowDownward fontSize='small' />
            </IconButton>
            <IconButton aria-label={globalize.translate('JellyboostAdminRemove')} onClick={remove}>
                <Close fontSize='small' />
            </IconButton>
        </>
    );
};
