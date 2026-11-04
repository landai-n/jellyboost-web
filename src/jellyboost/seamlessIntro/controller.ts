/* eslint-disable compat/compat -- AbortController is available in every supported browser */
import { KEEPALIVE_INTERVAL_MS, PREPARE_TIMEOUT_MS } from './constants';

/** What the playback manager resolves for the main item (same data its normal play path would build). */
export interface PreparedStream {
    itemId: string
    key: string
    maxBitrate: number | null | undefined
    mediaSource: unknown
    url: string
    isHls: boolean
    /** Only set for transcodes; used to ping / stop the server job. */
    playSessionId?: string | null
}

export interface ControllerDeps {
    /** Resolves the main item's stream, or null when it should not be prepared. */
    resolve: (signal: AbortSignal) => Promise<PreparedStream | null>
    prefetch: (stream: PreparedStream, signal: AbortSignal) => Promise<void>
    ping: (playSessionId: string) => Promise<unknown>
    stopEncoding: (playSessionId: string) => Promise<unknown>
    timeoutMs?: number
    keepAliveMs?: number
}

export class PreparedStreamHolder {
    private prepared: PreparedStream | null = null;
    private keepAlive: ReturnType<typeof setInterval> | undefined;

    constructor(private readonly deps: ControllerDeps) {}

    peek(itemId: string): PreparedStream | null {
        return this.prepared?.itemId === itemId ? this.prepared : null;
    }

    /** Never rejects. Resolves once the stream is ready, failed, or timed out. */
    async prepare(): Promise<boolean> {
        this.discard();
        const abort = new AbortController();
        const ref: { value: PreparedStream | null } = { value: null };
        let timer: ReturnType<typeof setTimeout> | undefined;

        const work = (async () => {
            ref.value = await this.deps.resolve(abort.signal);
            if (!ref.value || abort.signal.aborted) return false;
            await this.deps.prefetch(ref.value, abort.signal);
            return !abort.signal.aborted;
        })().catch((err: unknown) => {
            console.warn('[seamless-intro] prepare failed, falling back', err);
            return false;
        });

        const timeout = new Promise<boolean>(res => {
            timer = setTimeout(() => {
                console.warn('[seamless-intro] prepare timed out, falling back');
                abort.abort();
                res(false);
            }, this.deps.timeoutMs ?? PREPARE_TIMEOUT_MS);
        });

        const ok = await Promise.race([ work, timeout ]);
        clearTimeout(timer);

        if (ok && ref.value) {
            this.prepared = ref.value;
            this.startKeepAlive(ref.value);
            return true;
        }
        abort.abort();
        // The server job may already exist (PlaybackInfo done / segment requested): stop it.
        // `work` may still be mid-flight when we timed out, so also stop whatever it resolves later.
        void work.then(() => {
            if (ref.value?.playSessionId) void this.deps.stopEncoding(ref.value.playSessionId).catch(() => undefined);
        });
        return false;
    }

    /** Takes the prepared stream if `key` matches exactly; otherwise discards it. */
    take(itemId: string, key: string): PreparedStream | null {
        const p = this.prepared;
        if (!p || p.itemId !== itemId) return null;
        this.stopKeepAlive();
        this.prepared = null;
        if (p.key !== key) {
            if (p.playSessionId) void this.deps.stopEncoding(p.playSessionId).catch(() => undefined);
            return null;
        }
        return p;
    }

    /** Drops the prepared stream and stops its server job. */
    discard(): void {
        const p = this.prepared;
        this.stopKeepAlive();
        this.prepared = null;
        if (p?.playSessionId) void this.deps.stopEncoding(p.playSessionId).catch(() => undefined);
    }

    private startKeepAlive(p: PreparedStream) {
        this.stopKeepAlive();
        if (!p.playSessionId) return;
        const id = p.playSessionId;
        this.keepAlive = setInterval(() => {
            void this.deps.ping(id).catch(() => undefined);
        }, this.deps.keepAliveMs ?? KEEPALIVE_INTERVAL_MS);
    }

    private stopKeepAlive() {
        clearInterval(this.keepAlive);
        this.keepAlive = undefined;
    }
}

/* eslint-enable compat/compat */
