import { pascalKeys } from '../discover/config';
import type { ArchiveConfiguration, PolicyMode } from './types';

/** The named server configuration (`GET`/`POST /System/Configuration/jellyboost-archive`). */
export const CONFIG_KEY = 'jellyboost-archive';

export const DEFAULT_CONFIG: ArchiveConfiguration = {
    Enabled: false,
    LtsRoot: '',
    ThrottleWhileStreamingMBps: 20,
    StsFreeSpaceMarginGB: 20,
    LtsDeleteWindowStartHour: -1,
    LtsDeleteWindowEndHour: -1,
    PrewarmMB: 4,
    PolicyEnabled: false,
    PolicyMinAgeDays: 90,
    PolicyUnplayedDays: 60,
    PolicyMode: 'all',
    PolicyTargetFreePercent: 20
};

export type NumberKey = {
    [K in keyof ArchiveConfiguration]: ArchiveConfiguration[K] extends number ? K : never
}[keyof ArchiveConfiguration];

export interface NumberField {
    key: NumberKey
    min: number
    max: number
    /** i18n keys, suffixed `Help` for the helper text */
    label: string
}

/** The numeric settings, in display order. New server-side options are added here. */
export const NUMBER_FIELDS: readonly NumberField[] = [
    { key: 'ThrottleWhileStreamingMBps', min: 0, max: 10_000, label: 'JellyboostArchiveCfgThrottle' },
    { key: 'StsFreeSpaceMarginGB', min: 0, max: 1_000_000, label: 'JellyboostArchiveCfgMargin' },
    { key: 'LtsDeleteWindowStartHour', min: -1, max: 23, label: 'JellyboostArchiveCfgWindowStart' },
    { key: 'LtsDeleteWindowEndHour', min: -1, max: 23, label: 'JellyboostArchiveCfgWindowEnd' },
    { key: 'PrewarmMB', min: 0, max: 1024, label: 'JellyboostArchiveCfgPrewarm' }
];

/** The automatic archiving policy's numbers; they apply without a restart. */
export const POLICY_NUMBER_FIELDS: readonly NumberField[] = [
    { key: 'PolicyMinAgeDays', min: 0, max: 36_500, label: 'JellyboostArchivePolicyMinAge' },
    { key: 'PolicyUnplayedDays', min: 0, max: 36_500, label: 'JellyboostArchivePolicyUnplayed' },
    { key: 'PolicyTargetFreePercent', min: 1, max: 99, label: 'JellyboostArchivePolicyTargetFree' }
];

/** Numbers are edited as text, so that a field can be empty while typing. */
export interface ConfigForm {
    Enabled: boolean
    LtsRoot: string
    ThrottleWhileStreamingMBps: string
    StsFreeSpaceMarginGB: string
    LtsDeleteWindowStartHour: string
    LtsDeleteWindowEndHour: string
    PrewarmMB: string
    PolicyEnabled: boolean
    PolicyMinAgeDays: string
    PolicyUnplayedDays: string
    PolicyMode: PolicyMode
    PolicyTargetFreePercent: string
}

/** What the server sent, over the defaults. */
export function readConfig(raw: unknown): ArchiveConfiguration {
    return { ...DEFAULT_CONFIG, ...pascalKeys<Partial<ArchiveConfiguration>>(raw) };
}

export function toForm(config: ArchiveConfiguration): ConfigForm {
    return {
        Enabled: config.Enabled === true,
        LtsRoot: config.LtsRoot ?? '',
        ThrottleWhileStreamingMBps: String(config.ThrottleWhileStreamingMBps),
        StsFreeSpaceMarginGB: String(config.StsFreeSpaceMarginGB),
        LtsDeleteWindowStartHour: String(config.LtsDeleteWindowStartHour),
        LtsDeleteWindowEndHour: String(config.LtsDeleteWindowEndHour),
        PrewarmMB: String(config.PrewarmMB),
        PolicyEnabled: config.PolicyEnabled === true,
        PolicyMinAgeDays: String(config.PolicyMinAgeDays),
        PolicyUnplayedDays: String(config.PolicyUnplayedDays),
        PolicyMode: config.PolicyMode === 'untilFree' ? 'untilFree' : 'all',
        PolicyTargetFreePercent: String(config.PolicyTargetFreePercent)
    };
}

/** Whole numbers only: "12" is 12, "1.5", "", "abc" and "1e3" are not numbers here. */
export function parseWhole(value: string): number | null {
    const text = value.trim();
    return /^-?\d+$/.test(text) ? Number(text) : null;
}

export type ConfigErrors = Partial<Record<keyof ConfigForm, 'required' | 'range' | 'pair'>>;

export function validate(form: ConfigForm): ConfigErrors {
    const errors: ConfigErrors = {};
    if (form.Enabled && !form.LtsRoot.trim()) errors.LtsRoot = 'required';
    for (const field of NUMBER_FIELDS) {
        const n = parseWhole(form[field.key]);
        if (n === null || n < field.min || n > field.max) errors[field.key] = errors[field.key] ?? 'range';
    }

    for (const field of POLICY_NUMBER_FIELDS) {
        // the target only matters (and is only shown) in until-free mode
        if (field.key === 'PolicyTargetFreePercent' && form.PolicyMode !== 'untilFree') continue;
        const n = parseWhole(form[field.key]);
        if (n === null || n < field.min || n > field.max) errors[field.key] = 'range';
    }

    // a daily window needs both ends (and -1 on both means "no window")
    const start = parseWhole(form.LtsDeleteWindowStartHour);
    const end = parseWhole(form.LtsDeleteWindowEndHour);
    if (start !== null && end !== null && (start < 0) !== (end < 0)) {
        errors[start < 0 ? 'LtsDeleteWindowStartHour' : 'LtsDeleteWindowEndHour'] = 'pair';
    }

    return errors;
}

export const isValid = (errors: ConfigErrors) => Object.keys(errors).length === 0;

/**
 * The payload to save: the latest saved configuration (so that settings this page does not know about are kept) with
 * the form's values over it. Call `validate` first; invalid numbers fall back to the saved value.
 */
export function toPayload(latest: Record<string, unknown>, form: ConfigForm): Record<string, unknown> {
    const payload: Record<string, unknown> = {
        ...latest,
        Enabled: form.Enabled,
        LtsRoot: form.LtsRoot.trim(),
        PolicyEnabled: form.PolicyEnabled,
        PolicyMode: form.PolicyMode
    };
    for (const field of [ ...NUMBER_FIELDS, ...POLICY_NUMBER_FIELDS ]) {
        const n = parseWhole(form[field.key]);
        if (n !== null) payload[field.key] = n;
    }

    return payload;
}

/** The LTS root and the on/off switch are read once, at start: changing them needs a restart. */
export function needsRestart(saved: ArchiveConfiguration, form: ConfigForm): boolean {
    return saved.Enabled !== form.Enabled || (saved.LtsRoot ?? '').trim() !== form.LtsRoot.trim();
}
