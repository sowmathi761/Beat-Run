import { STORAGE_KEY } from '../config/constants.js';

const DEFAULT_SAVE = {
    settings: {
        muted: false,
        volume: 0.75,
        reducedMotion: false,
        endlessMode: false,
    },
    records: {},
};

/**
 * Persists user preferences and per-track high scores safely in localStorage.
 */
export class StorageManager {
    constructor() {
        this._data = this._load();
    }

    /**
     * @returns {{ muted: boolean, volume: number, reducedMotion: boolean, endlessMode: boolean }}
     */
    getSettings() {
        return { ...DEFAULT_SAVE.settings, ...this._data.settings };
    }

    /**
     * @param {Partial<typeof DEFAULT_SAVE.settings>} patch
     */
    updateSettings(patch) {
        this._data.settings = {
            ...this.getSettings(),
            ...patch,
        };
        this._save();
    }

    /**
     * Fetch saved best record for a track key (trackId or `${trackId}:endless`).
     * @param {string} recordKey
     * @returns {{ bestScore: number, bestAccuracy: number, bestCombo: number, bestRank: string } | null}
     */
    getTrackRecord(recordKey) {
        return this._data.records[recordKey] || null;
    }

    /**
     * Update track best record if any metric improves; returns whether it is a new high score.
     * @param {string} recordKey
     * @param {{ score: number, accuracy: number, maxCombo: number, rank: string }} stats
     * @returns {boolean}
     */
    saveTrackRecord(recordKey, stats) {
        const prev = this._data.records[recordKey] || {
            bestScore: 0,
            bestAccuracy: 0,
            bestCombo: 0,
            bestRank: '-',
        };

        const isNewBest = stats.score > prev.bestScore;
        this._data.records[recordKey] = {
            bestScore: Math.max(prev.bestScore, stats.score),
            bestAccuracy: Math.max(prev.bestAccuracy, stats.accuracy),
            bestCombo: Math.max(prev.bestCombo, stats.maxCombo),
            bestRank: this._higherRank(prev.bestRank, stats.rank),
        };
        this._save();
        return isNewBest;
    }

    /**
     * @param {string} a
     * @param {string} b
     * @returns {string}
     */
    _higherRank(a, b) {
        const order = { S: 5, A: 4, B: 3, C: 2, D: 1, '-': 0 };
        return (order[b] || 0) >= (order[a] || 0) ? b : a;
    }

    _load() {
        try {
            const raw = window.localStorage.getItem(STORAGE_KEY);
            if (!raw) return structuredClone(DEFAULT_SAVE);
            const parsed = JSON.parse(raw);
            return {
                settings: { ...DEFAULT_SAVE.settings, ...(parsed.settings || {}) },
                records: { ...(parsed.records || {}) },
            };
        } catch {
            return structuredClone(DEFAULT_SAVE);
        }
    }

    _save() {
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this._data));
        } catch {
            // Storage may be disabled in private browsing or restricted contexts.
        }
    }
}
