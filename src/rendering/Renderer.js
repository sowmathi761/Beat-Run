import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants.js';
import { BackgroundRenderer } from './BackgroundRenderer.js';
import { EntityRenderer } from './EntityRenderer.js';

/**
 * High-DPI Canvas 2D coordinator maintaining a crisp 1280x720 logical viewport,
 * screen shake impulses, and layered scene composition.
 */
export class Renderer {
    /**
     * @param {HTMLCanvasElement} canvas
     */
    constructor(canvas) {
        this._canvas = canvas;
        this._ctx = canvas.getContext('2d');
        this._bg = new BackgroundRenderer();
        this._entities = new EntityRenderer();

        this._shakeTimer = 0;
        this._shakeIntensity = 0;
        this._flashAlpha = 0;
        this._flashColor = '#ff2e97';

        this.resize = this.resize.bind(this);
        this.resize();
    }

    /**
     * Resize backing store to match CSS display bounds multiplied by devicePixelRatio.
     */
    resize() {
        const rect = this._canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetWidth = Math.max(1, Math.round((rect.width || GAME_WIDTH) * dpr));
        const targetHeight = Math.max(1, Math.round((rect.height || GAME_HEIGHT) * dpr));

        if (this._canvas.width !== targetWidth || this._canvas.height !== targetHeight) {
            this._canvas.width = targetWidth;
            this._canvas.height = targetHeight;
        }
    }

    /**
     * Trigger brief screen shake and subtle edge flash on impact or dash smash.
     * @param {number} intensity
     * @param {number} duration
     * @param {string} [flashColor]
     * @param {number} [flashAlpha]
     */
    triggerImpact(intensity, duration, flashColor = '#ff2e97', flashAlpha = 0.25) {
        this._shakeIntensity = Math.max(this._shakeIntensity, intensity);
        this._shakeTimer = Math.max(this._shakeTimer, duration);
        this._flashColor = flashColor;
        this._flashAlpha = Math.max(this._flashAlpha, flashAlpha);
    }

    /**
     * Decay active screen-space effects.
     * @param {number} dt
     */
    updateEffects(dt) {
        if (this._shakeTimer > 0) {
            this._shakeTimer = Math.max(0, this._shakeTimer - dt);
            if (this._shakeTimer === 0) this._shakeIntensity = 0;
        }
        if (this._flashAlpha > 0) {
            this._flashAlpha = Math.max(0, this._flashAlpha - dt * 1.4);
        }
    }

    /**
     * Render a full frame.
     * @param {object} scene
     */
    render(scene) {
        const ctx = this._ctx;
        if (!ctx) return;

        const scaleX = this._canvas.width / GAME_WIDTH;
        const scaleY = this._canvas.height / GAME_HEIGHT;

        ctx.save();
        ctx.scale(scaleX, scaleY);

        if (this._shakeTimer > 0 && !scene.reducedMotion) {
            const dx = (Math.random() * 2 - 1) * this._shakeIntensity;
            const dy = (Math.random() * 2 - 1) * this._shakeIntensity;
            ctx.translate(dx, dy);
        }

        this._bg.render(
            ctx,
            scene.track,
            scene.songTime,
            scene.beatEnergy,
            scene.spectrum,
            scene.reducedMotion,
        );

        this._entities.renderOrbs(ctx, scene.orbs, scene.track.theme, scene.songTime, scene.beatEnergy);
        this._entities.renderObstacles(ctx, scene.obstacles, scene.track.theme, scene.songTime, scene.beatEnergy);
        this._entities.renderBeatSignals(ctx, scene.obstacles, scene.track, scene.songTime, scene.beatEnergy);
        this._entities.renderPlayer(ctx, scene.player, scene.track.theme, scene.multiplier);
        this._entities.renderParticles(ctx, scene.particles);

        if (this._flashAlpha > 0) {
            ctx.save();
            ctx.globalAlpha = this._flashAlpha;
            ctx.fillStyle = this._flashColor;
            ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
            ctx.restore();
        }

        ctx.restore();
    }
}
