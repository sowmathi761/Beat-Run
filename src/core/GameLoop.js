/**
 * Manages the browser requestAnimationFrame loop with delta-time clamping
 * to keep physics stable across tab switches or frame hitches.
 */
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
        this._tick = this._tick.bind(this);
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
        const dt = Math.min(Math.max(rawDt, 0), 0.05);

        this._updateFn(dt, now);
        this._renderFn(now);

        this._rafId = requestAnimationFrame(this._tick);
    }
}
