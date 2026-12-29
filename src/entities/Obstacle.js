import { GROUND_Y, OBSTACLE_TYPES, PLAYER_X } from '../config/constants.js';

const OBSTACLE_SPECS = Object.freeze({
    [OBSTACLE_TYPES.SPIKE]: {
        width: 34,
        height: 48,
        yBottomOffset: 0,
        hitboxScaleX: 0.65,
        hitboxScaleY: 0.78,
        destructibleByDash: false,
    },
    [OBSTACLE_TYPES.DOUBLE_SPIKE]: {
        width: 64,
        height: 50,
        yBottomOffset: 0,
        hitboxScaleX: 0.74,
        hitboxScaleY: 0.78,
        destructibleByDash: false,
    },
    [OBSTACLE_TYPES.TALL_PILLAR]: {
        width: 38,
        height: 82,
        yBottomOffset: 0,
        hitboxScaleX: 0.75,
        hitboxScaleY: 0.88,
        destructibleByDash: false,
    },
    [OBSTACLE_TYPES.OVERHEAD_LASER]: {
        width: 74,
        height: 150,
        yBottomOffset: 42, // Leaves 42px slide tunnel above GROUND_Y (player slide hitbox is ~26px)
        hitboxScaleX: 0.82,
        hitboxScaleY: 0.94,
        destructibleByDash: false,
    },
    [OBSTACLE_TYPES.PULSE_GATE]: {
        width: 38,
        height: 165,
        yBottomOffset: 0,
        hitboxScaleX: 0.78,
        hitboxScaleY: 0.95,
        destructibleByDash: true,
    },
});

export class Obstacle {
    /**
     * @param {{ beat: number, targetTime: number, type: string, hint?: string | null }} config
     */
    constructor({ beat, targetTime, type, hint = null }) {
        this.beat = beat;
        this.targetTime = targetTime;
        this.type = type;
        this.hint = hint;

        const spec = OBSTACLE_SPECS[type] || OBSTACLE_SPECS[OBSTACLE_TYPES.SPIKE];
        this.width = spec.width;
        this.height = spec.height;
        this.bottomY = GROUND_Y - spec.yBottomOffset;
        this.topY = this.bottomY - this.height;
        this.hitboxScaleX = spec.hitboxScaleX;
        this.hitboxScaleY = spec.hitboxScaleY;
        this.destructibleByDash = spec.destructibleByDash;

        this.x = PLAYER_X + 2000;
        this.hit = false;
        this.shattered = false;
    }

    /**
     * Synchronize world X strictly from musical time.
     * @param {number} songTime
     * @param {number} scrollSpeed
     */
    updatePosition(songTime, scrollSpeed) {
        this.x = PLAYER_X + (this.targetTime - songTime) * scrollSpeed;
    }

    /**
     * @returns {{ left: number, right: number, top: number, bottom: number }}
     */
    getHitbox() {
        const hw = (this.width * this.hitboxScaleX) * 0.5;
        const hh = this.height * this.hitboxScaleY;
        return {
            left: this.x - hw,
            right: this.x + hw,
            top: this.bottomY - hh,
            bottom: this.bottomY,
        };
    }

    /**
     * @returns {boolean}
     */
    isOffscreenLeft() {
        return this.x + this.width < -140;
    }
}
