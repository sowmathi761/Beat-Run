/**
 * Manages the browser requestAnimationFrame loop with delta-time clamping
 * and bounded fixed-size sub-stepping so movement and collision checks
 * stay smooth and consistent across 60Hz, 120Hz, and 144Hz displays.
 */
const MAX_FRAME_DT = 0.05;
const MAX_SUBSTEP_DT = 1 / 60;

export class GameLoop {
    /**
     * @param {(dt: number, now: number) => void} updateFn
     * @param {(now: number) => void} renderFn
     */
    constructor(updateFn, renderFn) {
        this._updateFn = updateFn;
        this._renderFn = renderFn;
        this._rafId = null;
        this._lastTime = 0;
        this._running = false;
        this._fps = 60;
        this._tick = this._tick.bind(this);
    }

    /**
     * @returns {boolean}
     */
    isRunning() {
        return this._running;
    }

    /**
     * Smoothed frames-per-second estimate.
     * @returns {number}
     */
    getFps() {
        return Math.round(this._fps);
    }

    /**
     * Start the animation loop if not already running.
     */
    start() {
        if (this._running) return;
        this._running = true;
        this._lastTime = performance.now();
        this._rafId = requestAnimationFrame(this._tick);
    }

    /**
     * Stop the animation loop completely.
     */
    stop() {
        this._running = false;
        if (this._rafId !== null) {
            cancelAnimationFrame(this._rafId);
            this._rafId = null;
        }
    }

    /**
     * Reset timestamp reference (useful right after unpausing or window focus).
     */
    resetTiming() {
        this._lastTime = performance.now();
    }

    /**
     * @param {number} now
     */
    _tick(now) {
        if (!this._running) return;
        const rawDt = (now - this._lastTime) / 1000;
        this._lastTime = now;
        const clampedDt = Math.min(Math.max(rawDt, 0), MAX_FRAME_DT);

        if (rawDt > 0) {
            const instantFps = 1 / rawDt;
            this._fps = this._fps * 0.9 + instantFps * 0.1;
        }

        // Sub-step large frame deltas so physics never tunnels through obstacles
        let remaining = clampedDt;
        while (remaining > 0) {
            const stepDt = Math.min(remaining, MAX_SUBSTEP_DT);
            this._updateFn(stepDt, now);
            remaining -= stepDt;
        }

        this._renderFn(now);

        this._rafId = requestAnimationFrame(this._tick);
    }
}
