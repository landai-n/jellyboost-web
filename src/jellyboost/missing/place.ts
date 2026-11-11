import type { MissingEpisode, MissingSeason, MissingState } from './types';

/** A real season or episode on the page: its element's item id and its number. */
export interface Placed {
    id: string
    number: number
}

/**
 * Where each placeholder goes among the real items, which are in number order: before the first real item with a higher number,
 * or at the end (`before: null`). Placeholders whose number a real item already has are dropped.
 */
export function placeAmong<T>(real: Placed[], placeholders: T[], numberOf: (p: T) => number): { item: T, before: string | null }[] {
    const taken = new Set(real.map(r => r.number));
    return placeholders
        .filter(p => !taken.has(numberOf(p)))
        .sort((a, b) => numberOf(a) - numberOf(b))
        .map(item => ({
            item,
            before: real.find(r => r.number > numberOf(item))?.id ?? null
        }));
}

/** The episodes a season page lists as placeholders: every one Jellyfin does not have. */
export const episodePlaceholders = (season: MissingSeason | undefined): MissingEpisode[] =>
    season?.episodes?.filter(e => e.state !== 'available') ?? [];

/** The seasons a series page may add as placeholder cards (those the page already shows are dropped by {@link placeAmong}). */
export const seasonPlaceholders = (seasons: MissingSeason[]): MissingSeason[] =>
    seasons.filter(s => s.state !== 'available');

/** Whether a state moves by itself, so the page keeps refreshing. */
export const isMoving = (state: MissingState) => state === 'requested' || state === 'downloading';
