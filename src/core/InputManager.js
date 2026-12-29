/**
 * Unified keyboard, pointer, and touch input manager.
 * Maps raw input events into semantic game actions ('jump', 'slide', 'dash', 'pause', 'restart').
 */

const KEY_TO_ACTION = Object.freeze({
    Space: 'jump',
    KeyW: 'jump',
    ArrowUp: 'jump',
    KeyS: 'slide',
    ArrowDown: 'slide',
    KeyD: 'dash',
    ArrowRight: 'dash',
    ShiftLeft: 'dash',
    ShiftRight: 'dash',
    KeyK: 'dash',
    KeyE: 'dash',
    Escape: 'pause',
    KeyP: 'pause',
    KeyR: 'restart',
});

const PREVENT_DEFAULT_CODES = new Set([
    'Space',
    'ArrowUp',
    'ArrowDown',
    'ArrowRight',
]);

export class InputManager {
    constructor() {
        /** @type {Set<string>} */
        this._heldActions = new Set();
        /** @type {Map<string, number>} */
        this._pressedQueue = new Map();
        /** @type {Set<(action: string) => void>} */
        this._actionListeners = new Set();
        /** @type {Map<string, Set<string>>} */
        this._actionCodes = new Map();
        this._shouldPreventScroll = () => true;

        this._onKeyDown = this._onKeyDown.bind(this);
        this._onKeyUp = this._onKeyUp.bind(this);
        this._onBlur = this._onBlur.bind(this);
    }

    /**
     * Attach global keyboard and focus listeners.
     * @param {() => boolean} [shouldPreventScroll]
     */
    attach(shouldPreventScroll) {
        if (shouldPreventScroll) {
            this._shouldPreventScroll = shouldPreventScroll;
        }
        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
        window.addEventListener('blur', this._onBlur);
    }

    /**
     * Detach global listeners.
     */
    detach() {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
        window.removeEventListener('blur', this._onBlur);
    }

    /**
     * Register a callback fired immediately whenever an action press starts.
     * @param {(action: string) => void} listener
     * @returns {() => void}
     */
    onAction(listener) {
        this._actionListeners.add(listener);
        return () => this._actionListeners.delete(listener);
    }

    /**
     * Bind a DOM button or touch control element to a semantic action.
     * @param {HTMLElement | null} element
     * @param {string} action
     * @returns {() => void}
     */
    bindControlElement(element, action) {
        if (!element) return () => {};
        const pointerIdSource = `el:${action}:${Math.random().toString(36).slice(2, 7)}`;

        const handleDown = (event) => {
            event.preventDefault();
            event.stopPropagation();
            this.triggerAction(action, pointerIdSource);
        };

        const handleUp = (event) => {
            event.preventDefault();
            this.releaseAction(action, pointerIdSource);
        };

        element.addEventListener('pointerdown', handleDown);
        element.addEventListener('pointerup', handleUp);
        element.addEventListener('pointercancel', handleUp);
        element.addEventListener('pointerleave', handleUp);

        return () => {
            element.removeEventListener('pointerdown', handleDown);
            element.removeEventListener('pointerup', handleUp);
            element.removeEventListener('pointercancel', handleUp);
            element.removeEventListener('pointerleave', handleUp);
        };
    }

    /**
     * Programmatically trigger a press for a semantic action.
     * @param {string} action
     * @param {string} [sourceId]
     */
    triggerAction(action, sourceId = 'manual') {
        if (!this._actionCodes.has(action)) {
            this._actionCodes.set(action, new Set());
        }
        const sources = this._actionCodes.get(action);
        const alreadyHeld = sources.has(sourceId);
        sources.add(sourceId);
        this._heldActions.add(action);

        if (!alreadyHeld) {
            this._pressedQueue.set(action, (this._pressedQueue.get(action) || 0) + 1);
            for (const listener of [...this._actionListeners]) {
                listener(action);
            }
        }
    }

    /**
     * Release a previously triggered action source.
     * @param {string} action
     * @param {string} [sourceId]
     */
    releaseAction(action, sourceId = 'manual') {
        const sources = this._actionCodes.get(action);
        if (!sources) return;
        sources.delete(sourceId);
        if (sources.size === 0) {
            this._heldActions.delete(action);
        }
    }

    /**
     * Returns true once per discrete press of the given action.
     * @param {string} action
     * @returns {boolean}
     */
    consumeAction(action) {
        const count = this._pressedQueue.get(action) || 0;
        if (count <= 0) return false;
        this._pressedQueue.set(action, count - 1);
        return true;
    }

    /**
     * Check whether an action is currently held down.
     * @param {string} action
     * @returns {boolean}
     */
    isHeld(action) {
        return this._heldActions.has(action);
    }

    /**
     * Clear any queued presses or held states (useful when switching menus).
     */
    clearState() {
        this._heldActions.clear();
        this._pressedQueue.clear();
        this._actionCodes.clear();
    }

    /**
     * @param {KeyboardEvent} event
     */
    _onKeyDown(event) {
        const action = KEY_TO_ACTION[event.code];
        if (!action) return;

        if (PREVENT_DEFAULT_CODES.has(event.code) && this._shouldPreventScroll()) {
            event.preventDefault();
        }
        if (event.repeat) return;

        this.triggerAction(action, `key:${event.code}`);
    }

    /**
     * @param {KeyboardEvent} event
     */
    _onKeyUp(event) {
        const action = KEY_TO_ACTION[event.code];
        if (!action) return;
        this.releaseAction(action, `key:${event.code}`);
    }

    _onBlur() {
        this.clearState();
    }
}
