import { OBSTACLE_TYPES } from '../config/constants.js';
import { Obstacle } from '../entities/Obstacle.js';
import { BeatOrb } from '../entities/BeatOrb.js';

/**
 * 8-beat structured musical phrases guaranteeing clean recovery spacing
 * and natural visual telegraphing via Beat Orbs.
 */
const PHRASE_TEMPLATES = {
    'warmup-orbs': {
        obstacles: [],
        orbs: [
            { beat: 1, yOffset: 38 },
            { beat: 2, yOffset: 38 },
            { beat: 3, yOffset: 38 },
            { beat: 5, yOffset: 98 },
            { beat: 6, yOffset: 118 },
            { beat: 7, yOffset: 98 },
        ],
    },
    'groove-basic': {
        obstacles: [
            { beat: 2.0, type: OBSTACLE_TYPES.SPIKE },
            { beat: 6.0, type: OBSTACLE_TYPES.SPIKE },
        ],
        orbs: [
            { beat: 1.5, yOffset: 88 },
            { beat: 2.0, yOffset: 118 },
            { beat: 2.5, yOffset: 88 },
            { beat: 4.0, yOffset: 38 },
            { beat: 5.5, yOffset: 88 },
            { beat: 6.0, yOffset: 118 },
            { beat: 6.5, yOffset: 88 },
        ],
    },
    'slide-tunnel': {
        obstacles: [
            { beat: 2.0, type: OBSTACLE_TYPES.OVERHEAD_LASER, hint: 'SLIDE' },
            { beat: 6.0, type: OBSTACLE_TYPES.SPIKE },
        ],
        orbs: [
            { beat: 1.5, yOffset: 24 },
            { beat: 2.0, yOffset: 24 },
            { beat: 2.5, yOffset: 24 },
            { beat: 4.0, yOffset: 42 },
            { beat: 5.5, yOffset: 92 },
            { beat: 6.0, yOffset: 118 },
        ],
    },
    'orb-arc': {
        obstacles: [
            { beat: 2.0, type: OBSTACLE_TYPES.DOUBLE_SPIKE },
        ],
        orbs: [
            { beat: 1.5, yOffset: 96 },
            { beat: 2.0, yOffset: 128 },
            { beat: 2.5, yOffset: 96 },
            { beat: 4.0, yOffset: 38 },
            { beat: 5.0, yOffset: 38 },
            { beat: 6.0, yOffset: 95 },
            { beat: 7.0, yOffset: 145 },
        ],
    },
    'groove-double': {
        obstacles: [
            { beat: 1.5, type: OBSTACLE_TYPES.SPIKE },
            { beat: 4.0, type: OBSTACLE_TYPES.SPIKE },
            { beat: 6.5, type: OBSTACLE_TYPES.DOUBLE_SPIKE },
        ],
        orbs: [
            { beat: 1.5, yOffset: 115 },
            { beat: 4.0, yOffset: 115 },
            { beat: 6.5, yOffset: 124 },
        ],
    },
    'double-hop': {
        obstacles: [
            { beat: 2.0, type: OBSTACLE_TYPES.TALL_PILLAR },
            { beat: 5.5, type: OBSTACLE_TYPES.OVERHEAD_LASER, oscillateAmp: 10 },
        ],
        orbs: [
            { beat: 1.5, yOffset: 112 },
            { beat: 2.0, yOffset: 152 },
            { beat: 2.5, yOffset: 112 },
            { beat: 5.0, yOffset: 24 },
            { beat: 5.5, yOffset: 24 },
            { beat: 6.0, yOffset: 24 },
        ],
    },
    'dash-gate-drop': {
        obstacles: [
            { beat: 2.0, type: OBSTACLE_TYPES.PULSE_GATE, hint: 'DASH >>' },
            { beat: 5.0, type: OBSTACLE_TYPES.SPIKE },
            { beat: 7.25, type: OBSTACLE_TYPES.OVERHEAD_LASER },
        ],
        orbs: [
            { beat: 1.0, yOffset: 54 },
            { beat: 2.0, yOffset: 54 },
            { beat: 3.0, yOffset: 54 },
            { beat: 5.0, yOffset: 118 },
            { beat: 7.25, yOffset: 24 },
        ],
    },
    'orb-wave': {
        obstacles: [
            { beat: 4.0, type: OBSTACLE_TYPES.SPIKE },
        ],
        orbs: [
            { beat: 1.0, yOffset: 40 },
            { beat: 2.0, yOffset: 88 },
            { beat: 3.5, yOffset: 98 },
            { beat: 4.0, yOffset: 122 },
            { beat: 4.5, yOffset: 98 },
            { beat: 6.0, yOffset: 40 },
            { beat: 7.0, yOffset: 88 },
        ],
    },
    'low-high-mix': {
        obstacles: [
            { beat: 1.5, type: OBSTACLE_TYPES.SPIKE },
            { beat: 4.0, type: OBSTACLE_TYPES.OVERHEAD_LASER, oscillateAmp: 12 },
            { beat: 6.5, type: OBSTACLE_TYPES.PULSE_GATE },
        ],
        orbs: [
            { beat: 1.5, yOffset: 116 },
            { beat: 4.0, yOffset: 24 },
            { beat: 6.5, yOffset: 56 },
            { beat: 7.25, yOffset: 56 },
        ],
    },
    'rapid-sync': {
        obstacles: [
            { beat: 1.5, type: OBSTACLE_TYPES.DOUBLE_SPIKE },
            { beat: 3.75, type: OBSTACLE_TYPES.TALL_PILLAR, oscillateX: 14 },
            { beat: 5.75, type: OBSTACLE_TYPES.OVERHEAD_LASER, oscillateAmp: 14 },
            { beat: 7.5, type: OBSTACLE_TYPES.PULSE_GATE },
        ],
        orbs: [
            { beat: 1.5, yOffset: 124 },
            { beat: 3.75, yOffset: 152 },
            { beat: 5.75, yOffset: 24 },
            { beat: 7.5, yOffset: 56 },
        ],
    },
    'hyper-chain': {
        obstacles: [
            { beat: 1.0, type: OBSTACLE_TYPES.SPIKE },
            { beat: 2.75, type: OBSTACLE_TYPES.OVERHEAD_LASER, oscillateAmp: 14 },
            { beat: 4.5, type: OBSTACLE_TYPES.DOUBLE_SPIKE, oscillateX: 10 },
            { beat: 6.25, type: OBSTACLE_TYPES.OVERHEAD_LASER, oscillateAmp: 12 },
            { beat: 7.75, type: OBSTACLE_TYPES.PULSE_GATE },
        ],
        orbs: [
            { beat: 1.0, yOffset: 118 },
            { beat: 2.75, yOffset: 24 },
            { beat: 4.5, yOffset: 124 },
            { beat: 6.25, yOffset: 24 },
            { beat: 7.75, yOffset: 56 },
        ],
    },
    'apex-gauntlet': {
        obstacles: [
            { beat: 1.0, type: OBSTACLE_TYPES.TALL_PILLAR, oscillateX: 16, oscillateSpeed: 4.5 },
            { beat: 2.5, type: OBSTACLE_TYPES.OVERHEAD_LASER, oscillateAmp: 16, oscillateSpeed: 4.8 },
            { beat: 4.0, type: OBSTACLE_TYPES.PULSE_GATE, oscillateX: 12, oscillateSpeed: 4.2 },
            { beat: 5.5, type: OBSTACLE_TYPES.DOUBLE_SPIKE, oscillateX: 14, oscillateSpeed: 4.5 },
            { beat: 7.0, type: OBSTACLE_TYPES.OVERHEAD_LASER, oscillateAmp: 16, oscillateSpeed: 5.0 },
        ],
        orbs: [
            { beat: 1.0, yOffset: 152 },
            { beat: 2.5, yOffset: 24 },
            { beat: 4.0, yOffset: 56 },
            { beat: 5.5, yOffset: 124 },
            { beat: 7.0, yOffset: 24 },
        ],
    },
    'final-finale': {
        obstacles: [
            { beat: 1.0, type: OBSTACLE_TYPES.DOUBLE_SPIKE, oscillateX: 16, oscillateSpeed: 5.0, isFinale: true },
            { beat: 2.5, type: OBSTACLE_TYPES.OVERHEAD_LASER, oscillateAmp: 18, oscillateSpeed: 5.2, isFinale: true },
            { beat: 4.0, type: OBSTACLE_TYPES.TALL_PILLAR, oscillateX: 14, oscillateSpeed: 5.0, isFinale: true },
            { beat: 5.5, type: OBSTACLE_TYPES.OVERHEAD_LASER, oscillateAmp: 18, oscillateSpeed: 5.4, isFinale: true },
            { beat: 7.0, type: OBSTACLE_TYPES.PULSE_GATE, oscillateX: 10, oscillateSpeed: 4.6, isFinale: true, hint: 'FINALE!' },
        ],
        orbs: [
            { beat: 1.0, yOffset: 128 },
            { beat: 2.5, yOffset: 24 },
            { beat: 4.0, yOffset: 154 },
            { beat: 5.5, yOffset: 24 },
            { beat: 7.0, yOffset: 60 },
        ],
    },
};

export class BeatmapGenerator {
    /**
     * Generate the full beatmap for a finite track run.
     * @param {object} track
     * @returns {{ obstacles: Obstacle[], orbs: BeatOrb[], generatedUntilBeat: number }}
     */
    static generateTrack(track) {
        return BeatmapGenerator.generateRange(track, 0, track.durationBeats - 4, 0, true);
    }

    /**
     * Generate beat-quantized obstacles and orbs for a beat range [startBeat, endBeat).
     * Used both for initial generation and continuous Endless Mode streaming.
     * @param {object} track
     * @param {number} startBeat
     * @param {number} endBeat
     * @param {number} phraseSeedOffset
     * @param {boolean} [includeIntro]
     * @returns {{ obstacles: Obstacle[], orbs: BeatOrb[], generatedUntilBeat: number }}
     */
    static generateRange(track, startBeat, endBeat, phraseSeedOffset = 0, includeIntro = false) {
        const beatDuration = 60 / track.bpm;
        const obstacles = [];
        const orbs = [];
        const phrasePool = track.phrases || ['groove-basic', 'slide-tunnel', 'orb-arc'];

        let cursorBeat = startBeat;
        let phraseIndex = phraseSeedOffset;

        while (cursorBeat + 8 <= endBeat) {
            let templateName;
            if (includeIntro && cursorBeat === 0) {
                templateName = 'warmup-orbs';
            } else if (includeIntro && cursorBeat === 8) {
                templateName = 'groove-basic';
            } else if (includeIntro && cursorBeat === 16) {
                templateName = 'slide-tunnel';
            } else if (includeIntro && cursorBeat === 24 && phrasePool.includes('dash-gate-drop')) {
                templateName = 'dash-gate-drop';
            } else if (track.difficultyRating === 4 && cursorBeat + 16 > endBeat && cursorBeat + 8 <= endBeat) {
                templateName = 'final-finale';
            } else {
                templateName = phrasePool[phraseIndex % phrasePool.length];
            }

            const template = PHRASE_TEMPLATES[templateName] || PHRASE_TEMPLATES['groove-basic'];
            const showHints = includeIntro && cursorBeat < 36;

            for (const item of template.obstacles) {
                const beat = cursorBeat + item.beat;
                obstacles.push(
                    new Obstacle({
                        beat,
                        targetTime: beat * beatDuration,
                        type: item.type,
                        hint: showHints ? item.hint || null : null,
                        oscillateAmp: item.oscillateAmp || 0,
                        oscillateX: item.oscillateX || 0,
                        oscillateSpeed: item.oscillateSpeed || 4,
                        isFinale: Boolean(item.isFinale),
                    }),
                );
            }

            for (const orbDef of template.orbs) {
                const beat = cursorBeat + orbDef.beat;
                orbs.push(
                    new BeatOrb({
                        beat,
                        targetTime: beat * beatDuration,
                        yOffset: orbDef.yOffset,
                    }),
                );
            }

            cursorBeat += 8;
            phraseIndex += 1;
        }

        return {
            obstacles,
            orbs,
            generatedUntilBeat: cursorBeat,
        };
    }
}
