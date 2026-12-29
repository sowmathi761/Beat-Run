/**
 * Global game constants, physics tuning, timing windows, and state enums.
 * Keeping these centralized makes balance tweaks fast and predictable.
 */

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;
export const GROUND_Y = 560;
export const PLAYER_X = 220;

export const GAME_STATES = Object.freeze({
    MENU: 'menu',
    PLAYING: 'playing',
    PAUSED: 'paused',
    GAME_OVER: 'game_over',
    VICTORY: 'victory',
});

export const PLAYER_PHYSICS = Object.freeze({
    width: 44,
    height: 68,
    slideWidth: 54,
    slideHeight: 30,
    gravity: 2900,
    fastFallMultiplier: 2.65,
    jumpVelocity: -840,
    doubleJumpVelocity: -720,
    maxJumps: 1,
    coyoteTime: 0.085,
    jumpBufferTime: 0.11,
    slideDuration: 0.44,
    dashDuration: 0.22,
    dashCooldown: 0.46,
    maxHealth: 3,
    invulnerabilityDuration: 1.15,
});

export const TIMING_WINDOWS = Object.freeze({
    perfect: 0.065,
    great: 0.125,
    good: 0.185,
});

export const SCORING = Object.freeze({
    perfect: 120,
    great: 75,
    good: 40,
    dashSmash: 150,
    onBeatBonus: 25,
    survivalPerBeat: 10,
    streakBonusPerCombo: 10,
    finalClearBonus: 1500,
    healEveryCombo: 25,
    multipliers: [
        { minCombo: 30, value: 4 },
        { minCombo: 16, value: 3 },
        { minCombo: 8, value: 2 },
        { minCombo: 0, value: 1 },
    ],
});

export const OBSTACLE_TYPES = Object.freeze({
    SPIKE: 'spike',
    DOUBLE_SPIKE: 'double_spike',
    TALL_PILLAR: 'tall_pillar',
    OVERHEAD_LASER: 'overhead_laser',
    PULSE_GATE: 'pulse_gate',
});

export const STORAGE_KEY = 'beat_runner_save_v1';
