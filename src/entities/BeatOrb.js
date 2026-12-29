import { GROUND_Y, PLAYER_X } from '../config/constants.js';

export class BeatOrb {
    /**
     * @param {{ beat: number, targetTime: number, yOffset: number }} config
     */
    constructor({ beat, targetTime, yOffset }) {
        this.beat = beat;
        this.targetTime = targetTime;
        this.yOffset = yOffset;
        this.baseY = GROUND_Y - yOffset;
        this.y = this.baseY;
        this.x = PLAYER_X + 2000;
        this.radius = 15;
        this.pickupRadius = 40;

        this.collected = false;
        this.missed = false;
    }

    /**
     * Update world position synced to songTime with subtle vertical float.
     * @param {number} songTime
     * @param {number} scrollSpeed
     */
    update(songTime, scrollSpeed) {
        this.x = PLAYER_X + (this.targetTime - songTime) * scrollSpeed;
        this.y = this.baseY + Math.sin(songTime * 6 + this.beat) * 4;
    }

    /**
     * @returns {boolean}
     */
    isOffscreenLeft() {
        return this.x < -90;
    }
}
