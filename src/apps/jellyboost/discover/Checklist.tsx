import Check from '@mui/icons-material/Check';
import classNames from 'classnames';
import React, { type ChangeEvent, type FC, useCallback } from 'react';

export interface ChecklistOption {
    value: number
    label: string
    /** At the row's end, muted: "10 episodes · In your library". */
    hint?: string
    disabled?: boolean
}

const CheckRow: FC<{ option: ChecklistOption, checked: boolean, onToggle: (value: number, checked: boolean) => void }> = ({ option, checked, onToggle }) => {
    const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => onToggle(option.value, e.target.checked), [ option.value, onToggle ]);

    return (
        <label className={classNames('jbd-check-row', { disabled: option.disabled })}>
            <input type='checkbox' checked={checked} disabled={option.disabled} onChange={onChange} />
            <span className='jbd-check-box' aria-hidden='true'><Check /></span>
            <span>{option.label}</span>
            {option.hint && <span className='jbd-hint'>{option.hint}</span>}
        </label>
    );
};

interface ChecklistProps {
    options: ChecklistOption[]
    picked: number[]
    onChange: (picked: number[]) => void
}

/** The design system's checklist: one row per choice, in one bordered list (seasons to request or search again). */
const Checklist: FC<ChecklistProps> = ({ options, picked, onChange }) => {
    const onToggle = useCallback((value: number, checked: boolean) => {
        const rest = picked.filter(n => n !== value);
        onChange(checked ? [ ...rest, value ] : rest);
    }, [ picked, onChange ]);

    return (
        <div className='jbd-checklist'>
            {options.map(option => (
                <CheckRow key={option.value} option={option} checked={picked.includes(option.value)} onToggle={onToggle} />
            ))}
        </div>
    );
};

export default Checklist;
