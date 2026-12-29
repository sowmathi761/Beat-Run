/**
 * Lightweight publish-subscribe event bus used to keep gameplay, audio,
 * rendering, and UI modules cleanly decoupled.
 */
export class EventBus {
    constructor() {
        /** @type {Map<string, Set<Function>>} */
        this._listeners = new Map();
    }

    /**
     * Subscribe to an event name.
     * @param {string} event
     * @param {Function} handler
     * @returns {() => void} Unsubscribe callback
     */
    on(event, handler) {
        if (!this._listeners.has(event)) {
            this._listeners.set(event, new Set());
        }
        const handlers = this._listeners.get(event);
        handlers.add(handler);
        return () => this.off(event, handler);
    }

    /**
     * Unsubscribe a previously registered handler.
     * @param {string} event
     * @param {Function} handler
     */
    off(event, handler) {
        const handlers = this._listeners.get(event);
        if (!handlers) return;
        handlers.delete(handler);
        if (handlers.size === 0) {
            this._listeners.delete(event);
        }
    }

    /**
     * Emit an event synchronously to all registered subscribers.
     * @param {string} event
     * @param {*} payload
     */
    emit(event, payload) {
        const handlers = this._listeners.get(event);
        if (!handlers) return;
        for (const handler of [...handlers]) {
            handler(payload);
        }
    }

    /**
     * Remove all registered listeners.
     */
    clear() {
        this._listeners.clear();
    }
}
