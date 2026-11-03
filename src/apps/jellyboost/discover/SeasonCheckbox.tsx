import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import React, { type ChangeEvent, type FC, type ReactNode, useCallback } from 'react';

interface SeasonCheckboxProps {
    season: number
    label: ReactNode
    checked: boolean
    disabled?: boolean
    onToggle: (season: number, checked: boolean) => void
}

/** One season in a picker (to request, or to search again). */
const SeasonCheckbox: FC<SeasonCheckboxProps> = ({ season, label, checked, disabled, onToggle }) => {
    const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        onToggle(season, e.target.checked);
    }, [ season, onToggle ]);

    return (
        <FormControlLabel
            disabled={disabled}
            label={label}
            control={<Checkbox size='small' checked={checked} onChange={onChange} />}
        />
    );
};

/** The list after a season was ticked or unticked. */
export const toggleSeason = (list: number[], season: number, checked: boolean): number[] =>
    checked ? [ ...list.filter(n => n !== season), season ] : list.filter(n => n !== season);

export default SeasonCheckbox;
