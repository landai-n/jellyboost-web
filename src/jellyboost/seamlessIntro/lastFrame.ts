import { HOLD_FAILSAFE_MS, SPINNER_DELAY_MS } from './constants';

const BODY_CLASS = 'jb-hold-spinner';
let overlay: HTMLCanvasElement | null = null;
let spinnerTimer: ReturnType<typeof setTimeout> | undefined;
let failsafeTimer: ReturnType<typeof setTimeout> | undefined;

function ensureStyle() {
    if (document.getElementById('jb-hold-spinner-style')) return;
    const style = document.createElement('style');
    style.id = 'jb-hold-spinner-style';
    style.textContent = `body.${BODY_CLASS} .docspinner { display: none !important; }`;
    document.head.appendChild(style);
}

/** Intro items are tagged by the playback manager. */
export function isIntroItem(item: unknown): boolean {
    return !!(item as { JellyboostIntro?: boolean } | null | undefined)?.JellyboostIntro;
}

/**
 * Paints the current video frame over the player so nothing goes black while the next
 * source loads. Safe to call at any time; does nothing if the frame cannot be captured.
 */
export function holdLastFrame(video: HTMLVideoElement, container: HTMLElement | null | undefined): void {
    releaseLastFrame();
    if (!container || !video.videoWidth || !video.videoHeight) return;
    try {
        const scale = Math.min(1, 1920 / video.videoWidth);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        canvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;z-index:1;pointer-events:none;background:#000;'
            + `object-fit:${getComputedStyle(video).objectFit || 'contain'};`;
        container.appendChild(canvas);
        overlay = canvas;

        ensureStyle();
        document.body.classList.add(BODY_CLASS);
        // Only let the spinner through if the gap gets long.
        spinnerTimer = setTimeout(() => document.body.classList.remove(BODY_CLASS), SPINNER_DELAY_MS);
        failsafeTimer = setTimeout(releaseLastFrame, HOLD_FAILSAFE_MS);
    } catch (err) {
        console.debug('[seamless-intro] could not capture last frame', err);
        releaseLastFrame();
    }
}

export function releaseLastFrame(): void {
    clearTimeout(spinnerTimer);
    clearTimeout(failsafeTimer);
    spinnerTimer = failsafeTimer = undefined;
    document.body.classList.remove(BODY_CLASS);
    overlay?.remove();
    overlay = null;
}
