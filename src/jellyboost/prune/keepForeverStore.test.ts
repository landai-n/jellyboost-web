import { describe, expect, it, vi } from 'vitest';

import { createKeepForeverStore, KEEP_FOREVER_BATCH_MAX, KEEP_FOREVER_STALE_MS, normalizeId, supportsKeepForever, type KeepForeverStoreDeps } from './keepForeverStore';
import { keepForeverView } from './notices';
import type { PruneKeepForeverState, PruneKeepForeverStates } from './types';

const hex = (n: number) => n.toString(16).padStart(32, '0');
const A = hex(1);
const B = hex(2);
const C = hex(3);

function setup(over: Partial<KeepForeverStoreDeps> & { states?: PruneKeepForeverStates } = {}) {
    const timers: Array<() => void> = [];
    let clock = 1000;
    const states: PruneKeepForeverStates = over.states ?? {
        canChange: true,
        enabled: true,
        kept: { [A]: { kept: true, inherited: false }, [B]: { kept: false, inherited: false } }
    };
    const fetchStates = vi.fn<(ids: string[]) => Promise<PruneKeepForeverStates>>(async () => states);
    const state = (kept: boolean): PruneKeepForeverState => ({
        itemId: B, kind: 'movie', enabled: true, kept, inherited: false, canChange: true, keptByName: null, keptAt: null, replacements: []
    });
    const setKeep = vi.fn<(id: string) => Promise<PruneKeepForeverState>>(async () => state(true));
    const removeKeep = vi.fn<(id: string) => Promise<PruneKeepForeverState>>(async () => state(false));
    const store = createKeepForeverStore({
        fetchStates,
        setKeep,
        removeKeep,
        schedule: fn => {
            timers.push(fn);
        },
        now: () => clock,
        ...over
    });
    const run = async () => {
        while (timers.length > 0) timers.shift()!();
        await new Promise(resolve => {
            setTimeout(resolve, 0);
        });
    };
    return { store, fetchStates, setKeep, removeKeep, run, advance: (ms: number) => {
        clock += ms;
    } };
}

describe('supportsKeepForever', () => {
    it('is for movies, series and seasons only', () => {
        expect([ 'Movie', 'Series', 'Season' ].every(t => supportsKeepForever(t))).toBe(true);
        expect([ 'Episode', 'Person', 'Audio', 'MusicAlbum', 'Folder', 'BoxSet', '', null, undefined ].some(t => supportsKeepForever(t))).toBe(false);
    });
});

describe('normalizeId', () => {
    it('is the same for dashed, upper-case and plain ids', () => {
        expect(normalizeId('ABCDEF01-2345-6789-abcd-ef0123456789')).toBe('abcdef0123456789abcdef0123456789');
    });
});

describe('keep forever store: batching', () => {
    it('asks once for many buttons, whatever the spelling of the ids', async () => {
        const { store, fetchStates, run } = setup();
        const listener = vi.fn();
        const ids = [ A, B, `${C.slice(0, 8)}-${C.slice(8, 12)}-${C.slice(12, 16)}-${C.slice(16, 20)}-${C.slice(20)}`.toUpperCase(), A ];
        for (const id of ids) store.watch(id, listener);
        expect(fetchStates).not.toHaveBeenCalled();

        await run();

        expect(fetchStates).toHaveBeenCalledTimes(1);
        expect(fetchStates.mock.calls[0][0].slice().sort((a, b) => a.localeCompare(b))).toEqual([ A, B, C ]);
        expect(listener).toHaveBeenCalled();
        expect(store.get(A)).toEqual({ kept: true, inherited: false });
        expect(store.get(C)).toBeUndefined(); // not visible, or not supported
    });

    it('splits more than the cap into several requests', async () => {
        const { store, fetchStates, run } = setup();
        const total = KEEP_FOREVER_BATCH_MAX + 20;
        for (let i = 0; i < total; i++) store.watch(hex(1000 + i), () => undefined);
        await run();
        expect(fetchStates).toHaveBeenCalledTimes(2);
        expect(fetchStates.mock.calls.map(c => c[0].length).sort((a, b) => a - b)).toEqual([ 20, KEEP_FOREVER_BATCH_MAX ]);
    });

    it('caches: watching again does not ask, until the entry is stale', async () => {
        const { store, fetchStates, run, advance } = setup();
        store.watch(A, () => undefined);
        await run();
        store.watch(A, () => undefined);
        await run();
        expect(fetchStates).toHaveBeenCalledTimes(1);

        advance(KEEP_FOREVER_STALE_MS + 1);
        store.watch(A, () => undefined);
        await run();
        expect(fetchStates).toHaveBeenCalledTimes(2);
    });

    it('stops listening when unwatched', async () => {
        const { store, run } = setup();
        const listener = vi.fn();
        const stop = store.watch(A, listener);
        stop();
        await run();
        expect(listener).not.toHaveBeenCalled();
    });

    it('is off for good when the server has no such endpoint', async () => {
        const error = Object.assign(new Error('nope'), { status: 404 });
        const { store, fetchStates, run } = setup({ fetchStates: vi.fn(() => Promise.reject(error)) });
        const listener = vi.fn();
        store.watch(A, listener);
        await run();
        expect(store.isAvailable()).toBe(false);
        expect(store.reading(A)).toBeUndefined();
        expect(listener).toHaveBeenCalled();

        store.watch(B, () => undefined);
        await run();
        expect(fetchStates).not.toHaveBeenCalled();
    });

    it('does not retry a failing server in a loop, and draws nothing', async () => {
        const failing = vi.fn(() => Promise.reject(Object.assign(new Error('boom'), { status: 500 })));
        const { store, run } = setup({ fetchStates: failing });
        store.watch(A, () => undefined);
        await run();
        store.watch(A, () => undefined);
        await run();
        expect(failing).toHaveBeenCalledTimes(1);
        expect(store.reading(A)).toBeUndefined();
    });

    it('forgets everything when another person signs in', async () => {
        let key = 'one';
        const { store, fetchStates, run } = setup({ sessionKey: () => key });
        store.watch(A, () => undefined);
        await run();
        expect(store.reading(A)).toBeDefined();

        key = 'two';
        store.watch(B, () => undefined);
        expect(store.reading(A)).toBeUndefined();
        await run();
        expect(fetchStates).toHaveBeenCalledTimes(2);
    });
});

describe('keep forever store: rights and views', () => {
    it('reads the right to change from the answer and maps to the view of the details page', async () => {
        const states: PruneKeepForeverStates = {
            canChange: false,
            enabled: false,
            kept: { [A]: { kept: true, inherited: false }, [B]: { kept: false, inherited: false }, [C]: { kept: true, inherited: true } }
        };
        const { store, run } = setup({ states });
        for (const id of [ A, B, C ]) store.watch(id, () => undefined);
        await run();

        // while pruning is off the button stays; without the right: a read-only mark when kept, nothing otherwise
        expect(keepForeverView(store.reading(A))).toBe('label');
        expect(keepForeverView(store.reading(B))).toBe('hidden');
        expect(keepForeverView(store.reading(C))).toBe('label');
    });

    it('lets people who may change it toggle, except a season kept with its series', async () => {
        const states: PruneKeepForeverStates = {
            canChange: true,
            enabled: true,
            kept: { [A]: { kept: true, inherited: false }, [B]: { kept: false, inherited: false }, [C]: { kept: true, inherited: true } }
        };
        const { store, run } = setup({ states });
        for (const id of [ A, B, C ]) store.watch(id, () => undefined);
        await run();
        expect(keepForeverView(store.reading(A))).toBe('toggle');
        expect(keepForeverView(store.reading(B))).toBe('toggle');
        expect(keepForeverView(store.reading(C))).toBe('label');
    });

    it('options() offers keep and release only to people who may change it', async () => {
        const { store, run } = setup();
        await Promise.all([ store.load([ A, B, C ]), run() ]);
        expect(store.options([ A, B, C ])).toEqual({ keep: true, release: true });
        expect(store.options([ A ])).toEqual({ keep: false, release: true });
        expect(store.options([ C ])).toEqual({ keep: false, release: false });

        const { store: viewer, run: runViewer } = setup({ states: { canChange: false, enabled: true, kept: { [A]: { kept: true, inherited: false } } } });
        await Promise.all([ viewer.load([ A ]), runViewer() ]);
        expect(viewer.options([ A ])).toEqual({ keep: false, release: false });
    });
});

describe('keep forever store: toggling', () => {
    it('is optimistic, confirmed by the server, and shared by every button of the title', async () => {
        const onChanged = vi.fn();
        const { store, setKeep, run } = setup({ onChanged });
        const one = vi.fn();
        const two = vi.fn();
        store.watch(B, one);
        store.watch(B, two);
        await run();
        one.mockClear();
        two.mockClear();

        const pending = store.toggle(B);
        expect(store.get(B)?.kept).toBe(true); // at once
        expect(store.isBusy(B)).toBe(true);
        expect(one).toHaveBeenCalled();
        expect(two).toHaveBeenCalled();
        await pending;

        expect(setKeep).toHaveBeenCalledWith(B);
        expect(store.isBusy(B)).toBe(false);
        expect(onChanged).toHaveBeenCalledTimes(1);
    });

    it('releases with the delete call', async () => {
        const states: PruneKeepForeverStates = { canChange: true, enabled: true, kept: { [A]: { kept: true, inherited: false } } };
        const removeKeep = vi.fn<(id: string) => Promise<PruneKeepForeverState>>(async () => {
            states.kept[A] = { kept: false, inherited: false }; // what the server now says
            return { itemId: A, kind: 'movie', enabled: true, kept: false, inherited: false, canChange: true, keptByName: null, keptAt: null, replacements: [] } as PruneKeepForeverState;
        });
        const { store, run } = setup({ states, removeKeep });
        store.watch(A, () => undefined);
        await run();
        expect(store.get(A)?.kept).toBe(true);
        await store.toggle(A);
        await run();
        expect(removeKeep).toHaveBeenCalledWith(A);
        expect(store.get(A)?.kept).toBe(false);
    });

    it('reverts and throws when the server refuses', async () => {
        const { store, run } = setup({ setKeep: vi.fn(() => Promise.reject(new Error('403'))) });
        const listener = vi.fn();
        store.watch(B, listener);
        await run();

        await expect(store.toggle(B)).rejects.toThrow('403');

        expect(store.get(B)).toEqual({ kept: false, inherited: false });
        expect(store.isBusy(B)).toBe(false);
        expect(listener).toHaveBeenCalled();
    });

    it('ignores a second press while busy, and a season kept with its series', async () => {
        const { store, setKeep, run } = setup({
            states: { canChange: true, enabled: true, kept: { [B]: { kept: false, inherited: false }, [C]: { kept: true, inherited: true } } }
        });
        store.watch(B, () => undefined);
        store.watch(C, () => undefined);
        await run();

        const first = store.toggle(B);
        await store.toggle(B);
        await first;
        await store.toggle(C);
        expect(setKeep).toHaveBeenCalledTimes(1);
    });

    it('reads what is on screen again after a change (a series changes its seasons), in one request', async () => {
        const { store, fetchStates, run } = setup();
        store.watch(A, () => undefined);
        store.watch(B, () => undefined);
        await run();
        fetchStates.mockClear();

        await store.toggle(B);
        await run();

        expect(fetchStates).toHaveBeenCalledTimes(1);
        expect(fetchStates.mock.calls[0][0].slice().sort((a, b) => a.localeCompare(b))).toEqual([ A, B ]);
    });

    it('apply() takes a state learned elsewhere (the details page)', async () => {
        const { store, run } = setup();
        const listener = vi.fn();
        store.watch(B, listener);
        await run();
        listener.mockClear();

        store.apply(B.toUpperCase(), { kept: true, inherited: false }, true);

        expect(store.get(B)?.kept).toBe(true);
        expect(listener).toHaveBeenCalledTimes(1);
    });

    it('setMany keeps only what can change, with one refresh at the end', async () => {
        const { store, setKeep, removeKeep, fetchStates, run } = setup({
            states: { canChange: true, enabled: true, kept: { [A]: { kept: true, inherited: false }, [B]: { kept: false, inherited: false }, [C]: { kept: true, inherited: true } } }
        });
        const loading = store.setMany([ A, B, C ], true);
        await run();
        const result = await loading;

        expect(result).toEqual({ changed: 1, failed: 0 });
        expect(setKeep).toHaveBeenCalledTimes(1);
        expect(removeKeep).not.toHaveBeenCalled();
        expect(fetchStates.mock.calls.length).toBeLessThanOrEqual(2); // the read, then the refresh
    });
});
