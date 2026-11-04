/** Max time to prepare the main item (PlaybackInfo + first segment) before falling back to today's behaviour. */
export const PREPARE_TIMEOUT_MS = 20000;
/** Keep the intro's last frame on screen without a spinner for this long. */
export const SPINNER_DELAY_MS = 4000;
/** Hard cap on how long the held last frame may stay up. */
export const HOLD_FAILSAFE_MS = 30000;
/** Ping the prepared transcode (server kills idle HLS jobs after 60 s) this often. */
export const KEEPALIVE_INTERVAL_MS = 10000;
/** Bytes read from the first media segment (enough to prove it exists; the rest is cancelled). */
export const SEGMENT_PREFETCH_BYTES = 2 * 1024 * 1024;
/** Bytes requested for direct play / direct stream. */
export const DIRECT_PREFETCH_BYTES = 512 * 1024;
