import { pascalKeys } from '../discover/config';
import { parseWhole } from '../archive/config';
import type { PruneConfiguration } from './types';

/** The named server configuration (`GET`/`POST /System/Configuration/jellyboost-prune`). */
export const CONFIG_KEY = 'jellyboost-prune';

export const DEFAULT_CONFIG: PruneConfiguration = {
    Enabled: false,
    LowFreePercent: 10,
    TargetFreePercent: 15,
    NoticeDays: 7,
    MinAgeDays: 90,
    MaxTitlesPerNight: 20,
    MaxGigabytesPerNight: 500
};

export type NumberKey = Exclude<keyof PruneConfiguration, 'Enabled'>;

export interface NumberField {
    key: NumberKey
    min: number
    max: number
    /** i18n key, suffixed `Help` for the helper text */
    label: string
}

/** The numeric settings, in display order. */
export const NUMBER_FIELDS: readonly NumberField[] = [
    { key: 'LowFreePercent', min: 1, max: 90, label: 'JellyboostPruneCfgLow' },
    { key: 'TargetFreePercent', min: 2, max: 95, label: 'JellyboostPruneCfgTarget' },
    { key: 'NoticeDays', min: 1, max: 90, label: 'JellyboostPruneCfgNoticeDays' },
    { key: 'MinAgeDays', min: 0, max: 36_500, label: 'JellyboostPruneCfgMinAge' },
    { key: 'MaxTitlesPerNight', min: 1, max: 10_000, label: 'JellyboostPruneCfgMaxTitles' },
    { key: 'MaxGigabytesPerNight', min: 1, max: 1_000_000, label: 'JellyboostPruneCfgMaxGB' }
];

/** Numbers are edited as text, so that a field can be empty while typing. */
export type ConfigForm = { Enabled: boolean } & Record<NumberKey, string>;

/** What the server sent, over the defaults. */
export function readConfig(raw: unknown): PruneConfiguration {
    return { ...DEFAULT_CONFIG, ...pascalKeys<Partial<PruneConfiguration>>(raw) };
}

export function toForm(config: PruneConfiguration): ConfigForm {
    return {
        Enabled: config.Enabled === true,
        LowFreePercent: String(config.LowFreePercent),
        TargetFreePercent: String(config.TargetFreePercent),
        NoticeDays: String(config.NoticeDays),
        MinAgeDays: String(config.MinAgeDays),
        MaxTitlesPerNight: String(config.MaxTitlesPerNight),
        MaxGigabytesPerNight: String(config.MaxGigabytesPerNight)
    };
}

export type ConfigErrors = Partial<Record<keyof ConfigForm, 'range' | 'order'>>;

export function validate(form: ConfigForm): ConfigErrors {
    const errors: ConfigErrors = {};
    for (const field of NUMBER_FIELDS) {
        const n = parseWhole(form[field.key]);
        if (n === null || n < field.min || n > field.max) errors[field.key] = 'range';
    }

    // the target must be above the mark that starts pruning, or it would never stop
    const low = parseWhole(form.LowFreePercent);
    const target = parseWhole(form.TargetFreePercent);
    if (low !== null && target !== null && !errors.TargetFreePercent && target <= low) errors.TargetFreePercent = 'order';

    return errors;
}

export const isValid = (errors: ConfigErrors) => Object.keys(errors).length === 0;

/** The latest saved configuration (so settings this page does not know about are kept) with the form's values over it. */
export function toPayload(latest: Record<string, unknown>, form: ConfigForm): Record<string, unknown> {
    const payload: Record<string, unknown> = { ...latest, Enabled: form.Enabled };
    for (const field of NUMBER_FIELDS) {
        const n = parseWhole(form[field.key]);
        if (n !== null) payload[field.key] = n;
    }

    return payload;
}
