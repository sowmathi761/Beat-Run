import { GAME_HEIGHT, GAME_WIDTH, GROUND_Y, PLAYER_X } from '../config/constants.js';

/**
 * Renders the multi-layered cyber backdrop: gradient sky, beat-reactive horizon glow,
 * parallax geometric skyline, live equalizer spectrum bars, perspective floor grid,
 * and beat-quantized track markers.
 */
export class BackgroundRenderer {
    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {object} track
     * @param {number} songTime
     * @param {number} beatEnergy
     * @param {Float32Array} spectrum
     * @param {boolean} reducedMotion
     */
    render(ctx, track, songTime, beatEnergy, spectrum, reducedMotion) {
        const theme = track.theme;
        const pulse = reducedMotion ? beatEnergy * 0.25 : beatEnergy;

        // 1. Sky gradient
        const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        skyGrad.addColorStop(0, theme.skyTop);
        skyGrad.addColorStop(1, theme.skyBottom);
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, GAME_WIDTH, GROUND_Y);

        // 2. Beat-reactive atmospheric horizon bloom
        const glowRadius = 460 + pulse * 140;
        const horizonGlow = ctx.createRadialGradient(
            GAME_WIDTH * 0.55,
            GROUND_Y - 20,
            20,
            GAME_WIDTH * 0.55,
            GROUND_Y - 20,
            glowRadius,
        );
        horizonGlow.addColorStop(0, this._withAlpha(theme.secondary, 0.2 + pulse * 0.16));
        horizonGlow.addColorStop(0.55, this._withAlpha(theme.primary, 0.08 + pulse * 0.08));
        horizonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = horizonGlow;
        ctx.fillRect(0, 0, GAME_WIDTH, GROUND_Y);

        // 3. Distant geometric stars / particles
        this._renderStars(ctx, songTime, theme.primary);

        // 3.5. Rhythm-themed synthwave sun & pulsing beat rings
        this._renderRhythmSun(ctx, theme, pulse);

        // 3.8. Special kinetic speed lines during Level 4 finale
        if (track.difficultyRating === 4 && !reducedMotion) {
            this._renderSpeedLines(ctx, songTime, theme, pulse);
        }

        // 4. Parallax skyline silhouette
        this._renderSkyline(ctx, songTime * track.scrollSpeed * 0.08, 120, 'rgba(10, 14, 34, 0.55)', 110);
        this._renderSkyline(ctx, songTime * track.scrollSpeed * 0.16, 85, 'rgba(8, 12, 28, 0.82)', 75);

        // 5. Audio-reactive equalizer spectrum bars behind the track rail
        this._renderEqualizer(ctx, spectrum, theme, pulse);

        // 6. Ground surface & perspective neon grid
        this._renderGround(ctx, track, songTime, pulse);

        // 7. Player beat-sync reference marker line on the track
        this._renderHitLine(ctx, theme, pulse);
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} songTime
     * @param {string} color
     */
    _renderStars(ctx, songTime, color) {
        ctx.save();
        ctx.fillStyle = color;
        for (let i = 0; i < 24; i++) {
            const seedX = ((i * 193 + 71) % GAME_WIDTH);
            const y = 38 + ((i * 97 + 29) % (GROUND_Y - 210));
            const driftX = ((seedX - songTime * (10 + (i % 5) * 4)) % GAME_WIDTH + GAME_WIDTH) % GAME_WIDTH;
            const size = i % 3 === 0 ? 2.2 : 1.4;
            ctx.globalAlpha = 0.16 + 0.16 * Math.sin(songTime * 1.8 + i);
            ctx.fillRect(driftX, y, size, size);
        }
        ctx.restore();
    }

    /**
     * Draw a retro-futuristic striped sun with beat-reactive concentric pulse rings.
     * @param {CanvasRenderingContext2D} ctx
     * @param {object} theme
     * @param {number} pulse
     */
    _renderRhythmSun(ctx, theme, pulse) {
        const cx = GAME_WIDTH * 0.5;
        const cy = GROUND_Y - 120;
        const radius = 108 + pulse * 14;

        ctx.save();
        // Outer concentric pulse ring
        ctx.strokeStyle = this._withAlpha(theme.primary, 0.22 + pulse * 0.24);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 22 + pulse * 18, 0, Math.PI * 2);
        ctx.stroke();

        // Main gradient sun disc clipped to a circle
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.clip();

        const sunGrad = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius);
        sunGrad.addColorStop(0, this._withAlpha(theme.accent, 0.9));
        sunGrad.addColorStop(0.45, this._withAlpha(theme.secondary, 0.85));
        sunGrad.addColorStop(1, this._withAlpha(theme.primary, 0.35));
        ctx.fillStyle = sunGrad;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

        // Classic synthwave horizontal scanline cutouts across the lower half
        ctx.fillStyle = theme.skyBottom;
        for (let i = 0; i < 6; i++) {
            const stripeY = cy + 6 + i * 16;
            const stripeH = 2.5 + i * 1.1;
            ctx.fillRect(cx - radius, stripeY, radius * 2, stripeH);
        }
        ctx.restore();
    }

    /**
     * Kinetic neon speed-lines drawn across the sky during the final level.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} songTime
     * @param {object} theme
     * @param {number} pulse
     */
    _renderSpeedLines(ctx, songTime, theme, pulse) {
        ctx.save();
        ctx.strokeStyle = this._withAlpha(theme.accent, 0.14 + pulse * 0.18);
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 12; i++) {
            const y = 60 + ((i * 43) % (GROUND_Y - 120));
            const speed = 640 + (i % 4) * 140;
            const x = ((GAME_WIDTH - (songTime * speed + i * 190)) % (GAME_WIDTH + 220) + (GAME_WIDTH + 220)) % (GAME_WIDTH + 220) - 120;
            const len = 60 + pulse * 45;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + len, y);
            ctx.stroke();
        }
        ctx.restore();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} offsetPx
     * @param {number} baseHeight
     * @param {string} fillColor
     * @param {number} blockWidth
     */
    _renderSkyline(ctx, offsetPx, baseHeight, fillColor, blockWidth) {
        ctx.fillStyle = fillColor;
        const shift = offsetPx % blockWidth;
        const count = Math.ceil(GAME_WIDTH / blockWidth) + 2;

        ctx.beginPath();
        ctx.moveTo(0, GROUND_Y);
        for (let i = -1; i < count; i++) {
            const worldIdx = Math.floor(offsetPx / blockWidth) + i;
            const x = i * blockWidth - shift;
            const pseudo = Math.abs(Math.sin(worldIdx * 12.9898) * 43758.5453) % 1;
            const h = baseHeight * (0.45 + pseudo * 0.85);
            ctx.lineTo(x, GROUND_Y - h);
            ctx.lineTo(x + blockWidth, GROUND_Y - h);
        }
        ctx.lineTo(GAME_WIDTH, GROUND_Y);
        ctx.closePath();
        ctx.fill();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {Float32Array} spectrum
     * @param {object} theme
     * @param {number} pulse
     */
    _renderEqualizer(ctx, spectrum, theme, pulse) {
        const count = spectrum.length;
        const gap = 8;
        const barWidth = (GAME_WIDTH - gap * (count + 1)) / count;
        const maxHeight = 170 + pulse * 30;

        ctx.save();
        for (let i = 0; i < count; i++) {
            const val = spectrum[i];
            const h = Math.max(8, val * maxHeight);
            const x = gap + i * (barWidth + gap);
            const y = GROUND_Y - h;

            const grad = ctx.createLinearGradient(x, y, x, GROUND_Y);
            grad.addColorStop(0, this._withAlpha(i % 2 === 0 ? theme.primary : theme.secondary, 0.24));
            grad.addColorStop(1, this._withAlpha(theme.primary, 0.03));
            ctx.fillStyle = grad;
            ctx.fillRect(x, y, barWidth, h);
        }
        ctx.restore();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {object} track
     * @param {number} songTime
     * @param {number} pulse
     */
    _renderGround(ctx, track, songTime, pulse) {
        const theme = track.theme;
        const floorGrad = ctx.createLinearGradient(0, GROUND_Y, 0, GAME_HEIGHT);
        floorGrad.addColorStop(0, '#0c1129');
        floorGrad.addColorStop(1, '#050712');
        ctx.fillStyle = floorGrad;
        ctx.fillRect(0, GROUND_Y, GAME_WIDTH, GAME_HEIGHT - GROUND_Y);

        // Horizontal perspective depth lines
        ctx.strokeStyle = theme.gridColor;
        ctx.lineWidth = 1;
        const rows = 5;
        for (let r = 1; r <= rows; r++) {
            const t = r / rows;
            const y = GROUND_Y + Math.pow(t, 1.55) * (GAME_HEIGHT - GROUND_Y);
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(GAME_WIDTH, y);
            ctx.stroke();
        }

        // Beat-synced vertical floor markers scrolling to PLAYER_X
        const beatDuration = 60 / track.bpm;
        const firstBeat = Math.floor(songTime / beatDuration) - 2;
        const lastBeat = Math.ceil((songTime + (GAME_WIDTH - PLAYER_X) / track.scrollSpeed) / beatDuration) + 1;

        for (let b = firstBeat; b <= lastBeat; b++) {
            const beatTime = b * beatDuration;
            const x = PLAYER_X + (beatTime - songTime) * track.scrollSpeed;
            if (x < -80 || x > GAME_WIDTH + 80) continue;

            const isDownbeat = ((b % 4) + 4) % 4 === 0;
            const perspectiveSlope = (x - GAME_WIDTH * 0.5) * 0.34;

            ctx.strokeStyle = isDownbeat
                ? this._withAlpha(theme.primary, 0.38 + pulse * 0.2)
                : theme.gridColor;
            ctx.lineWidth = isDownbeat ? 2 : 1;

            ctx.beginPath();
            ctx.moveTo(x, GROUND_Y);
            ctx.lineTo(x + perspectiveSlope, GAME_HEIGHT);
            ctx.stroke();

            // Subtle tick along the top rail
            ctx.fillStyle = isDownbeat ? theme.primary : this._withAlpha(theme.primary, 0.45);
            ctx.fillRect(x - 1.5, GROUND_Y - (isDownbeat ? 10 : 5), 3, isDownbeat ? 10 : 5);
        }

        // Main neon ground rail
        ctx.save();
        ctx.strokeStyle = theme.primary;
        ctx.lineWidth = 3 + pulse * 1.5;
        ctx.shadowColor = theme.primary;
        ctx.shadowBlur = 12 + pulse * 10;
        ctx.beginPath();
        ctx.moveTo(0, GROUND_Y);
        ctx.lineTo(GAME_WIDTH, GROUND_Y);
        ctx.stroke();
        ctx.restore();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {object} theme
     * @param {number} pulse
     */
    _renderHitLine(ctx, theme, pulse) {
        ctx.save();
        ctx.strokeStyle = this._withAlpha(theme.primary, 0.22 + pulse * 0.18);
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(PLAYER_X, GROUND_Y - 190);
        ctx.lineTo(PLAYER_X, GROUND_Y);
        ctx.stroke();
        ctx.restore();
    }

    /**
     * Convert hex color to rgba string.
     * @param {string} hex
     * @param {number} alpha
     * @returns {string}
     */
    _withAlpha(hex, alpha) {
        const clean = hex.replace('#', '');
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
}
