import {
    type GrabDownloadState,
    type GrabEpisode,
    type GrabEvent,
    type GrabKind,
    type GrabSetting,
    type GrabSettingsPatch,
    type GrabTitleSummary,
    SETTING_GROUPS
} from './types';

const CANCELLABLE: readonly GrabDownloadState[] = [ 'queued', 'downloading', 'completed', 'importing' ];

/** Only these can be cancelled (the server answers 409 for the others). */
export function canCancelDownload(state: GrabDownloadState): boolean {
    return CANCELLABLE.includes(state);
}

/** Titles that have a file below the best tier, worst first, then by name. */
export function upgradeCandidates(titles: GrabTitleSummary[], kind: GrabKind | '', query: string): GrabTitleSummary[] {
    const needle = query.trim().toLowerCase();
    return titles
        .filter(t => t.hasFile && t.tier > 1)
        .filter(t => !kind || t.kind === kind)
        .filter(t => !needle || t.name.toLowerCase().includes(needle))
        .sort((a, b) => b.tier - a.tier || a.name.localeCompare(b.name));
}

/** No French dub exists, so the file is the best there is although below T1 (grab's effective tier). */
export function bestThatExists(t: Pick<GrabTitleSummary, 'tier' | 'effectiveTier'>): boolean {
    return t.tier > 1 && t.effectiveTier === 1;
}

/** grab's language names and their ISO 639-1 codes, for the names people read. */
const LANGUAGE_CODES: Record<string, string> = {
    english: 'en', french: 'fr', japanese: 'ja', korean: 'ko', spanish: 'es', romanian: 'ro', thai: 'th', german: 'de',
    italian: 'it', portuguese: 'pt', dutch: 'nl', chinese: 'zh', russian: 'ru', hindi: 'hi', telugu: 'te', tamil: 'ta',
    bengali: 'bn', swedish: 'sv', danish: 'da', norwegian: 'no', finnish: 'fi', polish: 'pl', turkish: 'tr', arabic: 'ar',
    hebrew: 'he', greek: 'el', czech: 'cs', hungarian: 'hu', ukrainian: 'uk', vietnamese: 'vi', indonesian: 'id',
    persian: 'fa', icelandic: 'is'
};

/** 'french' -> 'French' (or 'français' in French). Falls back to the name itself, capitalized. */
export function languageName(language: string, locale = 'en'): string {
    const code = LANGUAGE_CODES[language.toLowerCase()];
    try {
        const name = code ? new Intl.DisplayNames([ locale ], { type: 'language' }).of(code) : undefined;
        if (name) return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
    } catch {
        // an unknown locale: the plain name
    }
    return language.charAt(0).toUpperCase() + language.slice(1);
}

export interface SeasonTier {
    season: number
    tier: number
    tierLabel: string
    files: number
}

/** The worst file of each season that has files, in season order. */
export function seasonTiers(episodes: GrabEpisode[]): SeasonTier[] {
    const bySeason = new Map<number, SeasonTier>();
    for (const { season, file } of episodes) {
        if (!file) continue;
        const known = bySeason.get(season);
        if (!known) {
            bySeason.set(season, { season, tier: file.tier, tierLabel: file.tierLabel, files: 1 });
        } else {
            known.files++;
            if (file.tier > known.tier) {
                known.tier = file.tier;
                known.tierLabel = file.tierLabel;
            }
        }
    }

    return [ ...bySeason.values() ].sort((a, b) => a.season - b.season);
}

/** Newest first, whichever end the server kept. */
export function recentEvents(events: GrabEvent[], limit = 100): GrabEvent[] {
    return [ ...events ].sort((a, b) => b.id - a.id).slice(0, limit);
}

const SUMMARY_MAX = 160;

/** `key=value key=value` of an event's data; objects as JSON, nulls left out, cut when long. */
export function summarizeEventData(data: Record<string, unknown> | null | undefined): string {
    if (!data) return '';
    const parts: string[] = [];
    for (const [ key, value ] of Object.entries(data)) {
        if (value === null || value === undefined) continue;
        parts.push(`${key}=${typeof value === 'object' ? JSON.stringify(value) : String(value)}`);
    }
    const text = parts.join(' ');
    return text.length > SUMMARY_MAX ? `${text.slice(0, SUMMARY_MAX - 1)}…` : text;
}

/** The settings of each group, in the order of the form; unknown groups come last. */
export function groupSettings(settings: GrabSetting[]): { group: string, settings: GrabSetting[] }[] {
    const known: readonly string[] = SETTING_GROUPS;
    const groups = [ ...SETTING_GROUPS as readonly string[], ...new Set(settings.map(s => s.group).filter(g => !known.includes(g))) ];
    return groups
        .map(group => ({ group, settings: settings.filter(s => s.group === group) }))
        .filter(g => g.settings.length > 0);
}

/** What the form holds for a key: a boolean for a checkbox, the typed text for the others; null = reset to the default. */
export type SettingEdit = string | boolean | null;

export type SettingError = 'number' | 'integer' | 'range';

/** The text a number or text input starts from. */
export function inputText(value: GrabSetting['value']): string {
    return String(value ?? '');
}

/** Checks a typed number against the type and the limits of the setting; undefined when fine. */
export function validateNumber(setting: Pick<GrabSetting, 'type' | 'min' | 'max'>, text: string): SettingError | undefined {
    const trimmed = text.trim();
    const n = Number(trimmed);
    if (!trimmed || !Number.isFinite(n)) return 'number';
    if (setting.type === 'int' && !Number.isInteger(n)) return 'integer';
    if ((setting.min !== null && n < setting.min) || (setting.max !== null && n > setting.max)) return 'range';
    return undefined;
}

/** Whether a typed value differs from what the server holds. */
function changed(setting: GrabSetting, edit: string | boolean): boolean {
    if (setting.type === 'bool') return edit !== setting.value;
    if (setting.type === 'text') return edit !== inputText(setting.value);
    if (setting.type === 'secret') return edit !== ''; // never sent back: anything typed replaces it
    return Number(edit) !== setting.value;
}

/**
 * Only the keys that changed: the typed value, or null for a reset (of a key that is overridden).
 * `errors` lists the keys whose typed number is not acceptable; those are left out of the patch.
 */
export function buildPatch(settings: GrabSetting[], edits: Record<string, SettingEdit>): { patch: GrabSettingsPatch, errors: Record<string, SettingError> } {
    const patch: GrabSettingsPatch = {};
    const errors: Record<string, SettingError> = {};
    for (const setting of settings) {
        if (!(setting.key in edits)) continue;
        const edit = edits[setting.key];
        if (edit === null) {
            if (setting.overridden) patch[setting.key] = null;
        } else if (setting.type === 'int' || setting.type === 'float') {
            const error = validateNumber(setting, String(edit));
            if (error) errors[setting.key] = error;
            else if (changed(setting, edit)) patch[setting.key] = Number(edit);
        } else if (changed(setting, edit)) {
            patch[setting.key] = edit;
        }
    }

    return { patch, errors };
}
