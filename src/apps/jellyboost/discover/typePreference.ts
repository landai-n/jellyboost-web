import { isMediaType } from 'jellyboost/discover/catalogState';
import type { MediaType } from 'jellyboost/discover/types';

const KEY = 'jellyboost-discover-type';

/** Movies or series: the last choice, kept in this browser (private mode just forgets it). */
export function lastMediaType(): MediaType {
    try {
        const value = localStorage.getItem(KEY);
        return isMediaType(value) ? value : 'movie';
    } catch {
        return 'movie';
    }
}

export function rememberMediaType(type: MediaType): void {
    try {
        localStorage.setItem(KEY, type);
    } catch {
        /* not remembered */
    }
}
