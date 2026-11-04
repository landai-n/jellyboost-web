import type { PruneKeepForeverFlag, PruneKeepForeverState, PruneKeepForeverStates } from './types';

/** The most titles one request asks about (the server refuses more). */
export const KEEP_FOREVER_BATCH_MAX = 500;

/** How long a state read is trusted before the next button that asks refreshes it. */
export const KEEP_FOREVER_STALE_MS = 5 * 60 * 1000;

const KEEP_FOREVER_TYPES = [ 'Movie', 'Series', 'Season' ];

/** Whether the "Keep forever" button can exist on this kind of item (never on an episode: it follows its season). */
export const supportsKeepForever = (type: string | null | undefined): boolean => KEEP_FOREVER_TYPES.includes(type ?? '');

/** The same 32 lowercase hex digits whatever the spelling of the id. */
export const normalizeId = (id: string): string => id.replace(/-/g, '').toLowerCase();

export interface KeepForeverStoreDeps {
    /** One request for many titles. A 404 (`status` 404) means the server has no such feature. */
    fetchStates: (ids: string[]) => Promise<PruneKeepForeverStates>
    setKeep: (id: string) => Promise<PruneKeepForeverState>
    removeKeep: (id: string) => Promise<PruneKeepForeverState>
    /** Changes when the person or the server changes: the cache is dropped. */
    sessionKey?: () => string | undefined
    /** Runs `fn` once the buttons of a render have connected (default: a short timer). */
    schedule?: (fn: () => void) => void
    now?: () => number
    /** After a successful change (the details page refetches its own state). */
    onChanged?: () => void
}

type Listener = () => void;
interface Entry { flag: PruneKeepForeverFlag | null, at: number }

/** What a button needs to draw itself; `canChange` is the person's right, not the title's state. */
export interface KeepForeverReading {
    canChange: boolean
    kept: boolean
    inherited: boolean
}

/**
 * The "Keep forever" states of the titles on screen. Buttons `watch` an id; everything watched in the same tick is fetched
 * with one request (never one per card). States are cached, updated at once when a button is pressed and confirmed (or
 * reverted) by the server's answer.
 */
export function createKeepForeverStore(deps: KeepForeverStoreDeps) {
    const schedule = deps.schedule ?? ((fn: () => void) => {
        setTimeout(fn, 20);
    });
    const now = deps.now ?? (() => Date.now());
    const entries = new Map<string, Entry>();
    const listeners = new Map<string, Set<Listener>>();
    const busy = new Set<string>();
    let queue = new Set<string>();
    let scheduled = false;
    let inFlight = 0;
    let waiters: Array<() => void> = [];
    let available: boolean | undefined;
    let canChange = false;
    let session: string | undefined;
    let version = 0;

    const changed = (ids?: Iterable<string>) => {
        version++;
        const targets = ids ?? listeners.keys();
        for (const id of Array.from(targets)) {
            for (const listener of Array.from(listeners.get(id) ?? [])) listener();
        }
    };

    const checkSession = () => {
        const key = deps.sessionKey?.();
        if (key !== session) {
            const first = session === undefined;
            session = key;
            if (!first) {
                entries.clear();
                available = undefined;
                canChange = false;
                queue = new Set();
                changed();
            }
        }
    };

    const settle = () => {
        if (inFlight === 0 && !scheduled) {
            const done = waiters;
            waiters = [];
            for (const fn of done) fn();
        }
    };

    const fetchChunks = async (ids: string[]) => {
        const chunks: string[][] = [];
        for (let i = 0; i < ids.length; i += KEEP_FOREVER_BATCH_MAX) chunks.push(ids.slice(i, i + KEEP_FOREVER_BATCH_MAX));

        await Promise.all(chunks.map(async chunk => {
            inFlight++;
            try {
                const states = await deps.fetchStates(chunk);
                available = true;
                canChange = states.canChange;
                const at = now();
                for (const id of chunk) entries.set(id, { flag: states.kept[id] ?? null, at });
                changed(chunk);
            } catch (e) {
                if ((e as { status?: number })?.status === 404) {
                    available = false;
                    changed();
                } else {
                    // a failure is not retried at once: the buttons stay quiet until the entry is stale
                    const at = now();
                    for (const id of chunk) if (!entries.has(id)) entries.set(id, { flag: null, at });
                    changed(chunk);
                }
            } finally {
                inFlight--;
            }
        }));
    };

    const flush = async () => {
        scheduled = false;
        const ids = Array.from(queue);
        queue = new Set();
        if (ids.length > 0 && available !== false) await fetchChunks(ids);
        settle();
    };

    const enqueue = (id: string) => {
        if (available === false) return;
        const entry = entries.get(id);
        if (entry && now() - entry.at < KEEP_FOREVER_STALE_MS) return;
        queue.add(id);
        if (!scheduled) {
            scheduled = true;
            schedule(() => {
                void flush();
            });
        }
    };

    const idle = () => new Promise<void>(resolve => {
        if (inFlight === 0 && !scheduled) resolve();
        else waiters.push(resolve);
    });

    const flagOf = (id: string) => entries.get(normalizeId(id))?.flag ?? undefined;

    const store = {
        /** Changes whenever anything does (for `useSyncExternalStore`). */
        getVersion: () => version,

        /** False once the server said it has no such feature; undefined until the first answer. */
        isAvailable: () => available,

        /** Whether the person may change it, as of the last answer. */
        mayChange: () => canChange,

        /** The state of a title, when the server reported it. */
        get: flagOf,

        /** What a button draws: undefined while unknown, for titles the person cannot see and when the feature is off. */
        reading(id: string): KeepForeverReading | undefined {
            if (available !== true) return undefined;
            const flag = flagOf(id);
            return flag ? { canChange, kept: flag.kept, inherited: flag.inherited } : undefined;
        },

        isBusy: (id: string) => busy.has(normalizeId(id)),

        /** Starts reading a title (in the next batch unless it is fresh) and calls `listener` whenever its state changes. */
        watch(id: string, listener: Listener): () => void {
            checkSession();
            const key = normalizeId(id);
            let set = listeners.get(key);
            if (!set) {
                set = new Set();
                listeners.set(key, set);
            }
            set.add(listener);
            enqueue(key);
            return () => {
                const current = listeners.get(key);
                current?.delete(listener);
                if (current?.size === 0) listeners.delete(key);
            };
        },

        /** Reads titles without a button (menus) in the same batches; resolves when they are in. */
        async load(ids: string[]): Promise<void> {
            checkSession();
            for (const id of ids) enqueue(normalizeId(id));
            await idle();
        },

        /** Takes a state the page learned elsewhere (the details page button). */
        apply(id: string, flag: PruneKeepForeverFlag | null, mayChange?: boolean) {
            const key = normalizeId(id);
            entries.set(key, { flag, at: now() });
            if (mayChange !== undefined) canChange = mayChange;
            if (available === undefined) available = true;
            changed([ key ]);
        },

        /** Forgets what is cached: the next watch (or `refresh`) asks again. */
        invalidate(id?: string) {
            if (id === undefined) entries.clear();
            else entries.delete(normalizeId(id));
        },

        /** Asks again about every title being watched, in one request. */
        async refresh(): Promise<void> {
            const ids = Array.from(listeners.keys());
            if (ids.length === 0 || available === false) return;
            await fetchChunks(ids);
        },

        /**
         * Keeps the title forever, or lets it go. The button changes at once; when the server refuses the change is
         * undone and the error is thrown. Nothing happens when the title is unknown, busy or kept through its series.
         */
        async toggle(id: string, quiet = false): Promise<void> {
            const key = normalizeId(id);
            const before = entries.get(key)?.flag;
            if (!before || busy.has(key) || (before.kept && before.inherited)) return;

            busy.add(key);
            entries.set(key, { flag: { kept: !before.kept, inherited: false }, at: now() });
            changed([ key ]);
            try {
                const state = before.kept ? await deps.removeKeep(key) : await deps.setKeep(key);
                canChange = state.canChange;
                entries.set(key, { flag: { kept: state.kept, inherited: state.inherited }, at: now() });
            } catch (e) {
                entries.set(key, { flag: before, at: now() });
                busy.delete(key);
                changed([ key ]);
                if (!quiet) void store.refresh().catch(() => undefined);
                throw e;
            }
            busy.delete(key);
            changed([ key ]);
            if (quiet) return;
            deps.onChanged?.();
            // a series changes its seasons, a season may change its series' label: read what is on screen again
            void store.refresh().catch(() => undefined);
        },

        /** Keeps (or releases) every title among `ids` that this change applies to. Returns how many failed. */
        async setMany(ids: string[], keep: boolean): Promise<{ changed: number, failed: number }> {
            await store.load(ids);
            let done = 0;
            let failed = 0;
            for (const id of ids) {
                const flag = flagOf(id);
                if (!flag || flag.inherited || flag.kept === keep) continue;
                try {
                    await store.toggle(id, true);
                    done++;
                } catch {
                    failed++;
                }
            }
            if (done + failed > 0) {
                if (done > 0) deps.onChanged?.();
                await store.refresh().catch(() => undefined);
            }
            return { changed: done, failed };
        },

        /** Whether some of `ids` could be kept, and whether some could be released (for the multi-select menu). */
        options(ids: string[]): { keep: boolean, release: boolean } {
            if (available !== true || !canChange) return { keep: false, release: false };
            let keep = false;
            let release = false;
            for (const id of ids) {
                const flag = flagOf(id);
                if (!flag || flag.inherited) continue;
                if (flag.kept) release = true;
                else keep = true;
            }
            return { keep, release };
        }
    };

    return store;
}

export type KeepForeverStore = ReturnType<typeof createKeepForeverStore>;
