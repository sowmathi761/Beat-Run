/**
 * Built-in track definitions with optional hydration from assets/data/tracks.json.
 * Keeping defaults embedded ensures instant startup with zero network race conditions.
 */

const BUILTIN_TRACKS = [
    {
        id: 'neon-pulse',
        title: 'Neon Pulse',
        subtitle: 'Beginner Jump & Slide Training',
        bpm: 96,
        durationBeats: 96,
        difficulty: 'Training',
        difficultyRating: 1,
        scrollSpeed: 360,
        theme: {
            primary: '#00f0ff',
            secondary: '#ff2e97',
            accent: '#ffe156',
            skyTop: '#080d22',
            skyBottom: '#181038',
            gridColor: 'rgba(0, 240, 255, 0.22)',
        },
        progression: [36, 43, 40, 41],
        arpPattern: [0, 7, 12, 14, 12, 7, 10, 12],
        phrases: ['warmup-orbs', 'groove-basic', 'slide-tunnel', 'orb-wave'],
    },
    {
        id: 'cyber-drift',
        title: 'Cyber Drift',
        subtitle: 'Electric Grid Rush',
        bpm: 128,
        durationBeats: 160,
        difficulty: 'Groove',
        difficultyRating: 2,
        scrollSpeed: 500,
        theme: {
            primary: '#2effb2',
            secondary: '#7c5cff',
            accent: '#ffd166',
            skyTop: '#061520',
            skyBottom: '#131036',
            gridColor: 'rgba(46, 255, 178, 0.22)',
        },
        progression: [38, 45, 41, 43],
        arpPattern: [0, 3, 7, 12, 10, 7, 15, 12],
        phrases: ['groove-basic', 'slide-tunnel', 'dash-gate-drop', 'double-hop', 'orb-wave', 'low-high-mix'],
    },
    {
        id: 'hyperdrive',
        title: 'Hyperdrive',
        subtitle: 'Overclocked Tempo',
        bpm: 144,
        durationBeats: 192,
        difficulty: 'Hyper',
        difficultyRating: 3,
        scrollSpeed: 570,
        theme: {
            primary: '#ff5e7e',
            secondary: '#00e5ff',
            accent: '#ffe66d',
            skyTop: '#14081c',
            skyBottom: '#270d2e',
            gridColor: 'rgba(255, 94, 126, 0.24)',
        },
        progression: [40, 48, 43, 45],
        arpPattern: [0, 7, 10, 12, 15, 12, 10, 19],
        phrases: ['double-hop', 'dash-gate-drop', 'low-high-mix', 'rapid-sync', 'hyper-chain', 'orb-wave'],
    },
    {
        id: 'apex-reactor',
        title: 'Apex Reactor',
        subtitle: 'Final Overdrive Gauntlet',
        bpm: 160,
        durationBeats: 224,
        difficulty: 'Final',
        difficultyRating: 4,
        scrollSpeed: 620,
        theme: {
            primary: '#ff3d6e',
            secondary: '#b55cff',
            accent: '#ffe156',
            skyTop: '#160516',
            skyBottom: '#2d0b33',
            gridColor: 'rgba(181, 92, 255, 0.28)',
        },
        progression: [41, 48, 44, 46],
        arpPattern: [0, 7, 12, 15, 19, 15, 12, 10],
        phrases: ['rapid-sync', 'hyper-chain', 'apex-gauntlet', 'low-high-mix', 'apex-gauntlet'],
    },
];

export class TrackCatalog {
    constructor() {
        this._tracks = structuredClone(BUILTIN_TRACKS);
    }

    /**
     * Load track overrides from assets/data/tracks.json if available.
     */
    async loadFromManifest() {
        try {
            const response = await fetch('assets/data/tracks.json');
            if (!response.ok) return;
            const data = await response.json();
            if (Array.isArray(data.tracks) && data.tracks.length > 0) {
                this._tracks = data.tracks;
            }
        } catch {
            // Keep built-in tracks if manifest cannot be fetched.
        }
    }

    /**
     * @returns {Array<object>}
     */
    getAll() {
        return this._tracks;
    }

    /**
     * @param {string} id
     * @returns {object}
     */
    getById(id) {
        return this._tracks.find((t) => t.id === id) || this._tracks[0];
    }
}
