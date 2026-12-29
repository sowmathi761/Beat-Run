import { GAME_WIDTH, GROUND_Y, OBSTACLE_TYPES, PLAYER_X } from '../config/constants.js';

/**
 * Renders beat orbs, rhythmic hazards, the articulated runner silhouette,
 * and particle / shockwave / floating text effects.
 */
export class EntityRenderer {
    /**
     * Draw approaching beat-signal timing indicators (JUMP / SLIDE / DASH)
     * synchronized to each obstacle's musical targetTime.
     * @param {CanvasRenderingContext2D} ctx
     * @param {Array<import('../entities/Obstacle.js').Obstacle>} obstacles
     * @param {object} track
     * @param {number} songTime
     * @param {number} beatEnergy
     */
    renderBeatSignals(ctx, obstacles, track, songTime, beatEnergy) {
        const beatDuration = 60 / track.bpm;
        const lookahead = beatDuration * 2.2;
        const theme = track.theme;

        ctx.save();
        for (const obs of obstacles) {
            if (obs.shattered || obs.hit) continue;
            const timeUntil = obs.targetTime - songTime;
            if (timeUntil <= 0 || timeUntil > lookahead) continue;

            const progress = 1 - timeUntil / lookahead; // 0 = far, 1 = on beat line
            const isSlide = obs.type === OBSTACLE_TYPES.OVERHEAD_LASER;
            const isDash = obs.type === OBSTACLE_TYPES.PULSE_GATE;
            const color = isDash ? theme.accent : isSlide ? theme.secondary : theme.primary;
            const label = isDash ? '» DASH' : isSlide ? '▼ SLIDE' : '▲ JUMP';
            const markerY = isSlide ? GROUND_Y - 122 : isDash ? GROUND_Y - 96 : GROUND_Y - 148;

            // Approaching beacon marker floating above the obstacle rail
            const alpha = Math.min(1, 0.35 + progress * 0.65);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = 'rgba(8, 12, 30, 0.82)';
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.6 + (progress > 0.72 ? beatEnergy * 1.2 : 0);
            ctx.shadowColor = color;
            ctx.shadowBlur = 8 + progress * 10;

            const pillW = 74;
            const pillH = 22;
            const drawX = Math.max(PLAYER_X + 18, Math.min(GAME_WIDTH - 48, obs.x));
            ctx.beginPath();
            ctx.roundRect(drawX - pillW * 0.5, markerY - pillH * 0.5, pillW, pillH, 999);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = color;
            ctx.font = '800 11px system-ui, -apple-system, Segoe UI, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, drawX, markerY + 0.5);

            // Closing timing ring anchored on the player's beat line for the nearest hazard
            if (timeUntil <= beatDuration * 1.15) {
                const ringProgress = 1 - timeUntil / (beatDuration * 1.15);
                const outerR = 46 - ringProgress * 26;
                ctx.globalAlpha = 0.28 + ringProgress * 0.65;
                ctx.strokeStyle = color;
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(PLAYER_X, GROUND_Y - 34, Math.max(14, outerR), 0, Math.PI * 2);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {Array<import('../entities/BeatOrb.js').BeatOrb>} orbs
     * @param {object} theme
     * @param {number} songTime
     * @param {number} beatEnergy
     */
    renderOrbs(ctx, orbs, theme, songTime, beatEnergy) {
        ctx.save();
        for (const orb of orbs) {
            if (orb.collected || orb.x < -50 || orb.x > GAME_WIDTH + 50) continue;

            const pulseScale = 1 + beatEnergy * 0.18;
            ctx.save();
            ctx.translate(orb.x, orb.y);
            ctx.scale(pulseScale, pulseScale);

            // Outer aura ring
            ctx.strokeStyle = theme.primary;
            ctx.lineWidth = 2.4;
            ctx.shadowColor = theme.primary;
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(0, 0, orb.radius, 0, Math.PI * 2);
            ctx.stroke();

            // Rotating inner diamond core
            ctx.rotate(songTime * 3.2 + orb.beat);
            ctx.fillStyle = '#f2fbff';
            ctx.strokeStyle = theme.secondary;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, -8);
            ctx.lineTo(8, 0);
            ctx.lineTo(0, 8);
            ctx.lineTo(-8, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.restore();
        }
        ctx.restore();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {Array<import('../entities/Obstacle.js').Obstacle>} obstacles
     * @param {object} theme
     * @param {number} songTime
     * @param {number} beatEnergy
     */
    renderObstacles(ctx, obstacles, theme, songTime, beatEnergy) {
        for (const obs of obstacles) {
            if (obs.shattered || obs.x < -120 || obs.x > GAME_WIDTH + 120) continue;

            if (obs.type === OBSTACLE_TYPES.SPIKE) {
                this._drawSpike(ctx, obs.x, obs.bottomY, obs.width, obs.height, theme);
            } else if (obs.type === OBSTACLE_TYPES.DOUBLE_SPIKE) {
                const half = obs.width * 0.5;
                this._drawSpike(ctx, obs.x - half * 0.45, obs.bottomY, half * 0.96, obs.height, theme);
                this._drawSpike(ctx, obs.x + half * 0.45, obs.bottomY, half * 0.96, obs.height, theme);
            } else if (obs.type === OBSTACLE_TYPES.TALL_PILLAR) {
                this._drawPillar(ctx, obs, theme, beatEnergy);
            } else if (obs.type === OBSTACLE_TYPES.OVERHEAD_LASER) {
                this._drawOverheadLaser(ctx, obs, theme, songTime);
            } else if (obs.type === OBSTACLE_TYPES.PULSE_GATE) {
                this._drawPulseGate(ctx, obs, theme, songTime, beatEnergy);
            }

            if (obs.isFinale) {
                ctx.save();
                ctx.strokeStyle = theme.accent;
                ctx.lineWidth = 2 + beatEnergy * 2;
                ctx.globalAlpha = 0.55 + beatEnergy * 0.4;
                ctx.beginPath();
                ctx.roundRect(obs.x - obs.width * 0.5 - 5, obs.topY - 5, obs.width + 10, obs.height + 10, 8);
                ctx.stroke();
                ctx.restore();
            }

            if (obs.hint) {
                this._drawActionHint(ctx, obs.x, Math.max(85, obs.topY - 22), obs.hint, theme);
            }
        }
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {import('../entities/Player.js').Player} player
     * @param {object} theme
     * @param {number} multiplier
     */
    renderPlayer(ctx, player, theme, multiplier) {
        // 1. Dash afterimages
        for (const ghost of player.afterimages) {
            ctx.save();
            ctx.globalAlpha = ghost.alpha * 0.55;
            this._drawRunnerPose(ctx, ghost.x, ghost.y, player, theme.primary, theme.secondary, true);
            ctx.restore();
        }

        // 2. Flowing energy scarf ribbon
        if (player.ribbonTrail.length > 1) {
            ctx.save();
            ctx.strokeStyle = player.dashing ? theme.accent : theme.secondary;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.shadowColor = player.dashing ? theme.accent : theme.secondary;
            ctx.shadowBlur = 12;

            for (let i = 0; i < player.ribbonTrail.length - 1; i++) {
                const a = player.ribbonTrail[i];
                const b = player.ribbonTrail[i + 1];
                const ratio = 1 - i / player.ribbonTrail.length;
                ctx.globalAlpha = ratio * 0.85;
                ctx.lineWidth = Math.max(1.5, ratio * 8);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
            }
            ctx.restore();
        }

        // 3. Ground shadow
        const heightOffGround = Math.max(0, GROUND_Y - player.y);
        const shadowScale = Math.max(0.35, 1 - heightOffGround / 220);
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.ellipse(player.x, GROUND_Y + 4, 24 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 4. Blink slightly when invulnerable after taking a hit
        if (player.isInvulnerable() && Math.floor(player.invulnTimer * 18) % 2 === 0) {
            ctx.save();
            ctx.globalAlpha = 0.35;
            this._drawRunnerPose(ctx, player.x, player.y, player, theme.primary, theme.secondary, false, multiplier);
            ctx.restore();
            return;
        }

        this._drawRunnerPose(ctx, player.x, player.y, player, theme.primary, theme.secondary, false, multiplier);
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {import('../entities/ParticleSystem.js').ParticleSystem} particles
     */
    renderParticles(ctx, particles) {
        ctx.save();
        // Expanding beat rings
        for (const ring of particles.rings) {
            const alpha = Math.max(0, ring.life / ring.maxLife);
            ctx.globalAlpha = alpha * 0.85;
            ctx.strokeStyle = ring.color;
            ctx.lineWidth = ring.lineWidth * alpha;
            ctx.shadowColor = ring.color;
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Sparks
        for (const p of particles.particles) {
            const alpha = Math.max(0, p.life / p.maxLife);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
            ctx.fill();
        }

        // Floating judgment & bonus callouts
        ctx.shadowBlur = 6;
        ctx.textAlign = 'center';
        ctx.font = '800 18px system-ui, -apple-system, Segoe UI, sans-serif';
        for (const t of particles.texts) {
            const alpha = Math.max(0, t.life / t.maxLife);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = t.color;
            ctx.shadowColor = t.color;
            ctx.fillText(t.text, t.x, t.y);
        }
        ctx.restore();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} cx
     * @param {number} bottomY
     * @param {number} width
     * @param {number} height
     * @param {object} theme
     */
    _drawSpike(ctx, cx, bottomY, width, height, theme) {
        ctx.save();
        const grad = ctx.createLinearGradient(cx, bottomY - height, cx, bottomY);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.28, theme.secondary);
        grad.addColorStop(1, '#581242');

        ctx.fillStyle = grad;
        ctx.strokeStyle = '#ff9be0';
        ctx.lineWidth = 2;
        ctx.shadowColor = theme.secondary;
        ctx.shadowBlur = 14;

        ctx.beginPath();
        ctx.moveTo(cx, bottomY - height);
        ctx.lineTo(cx + width * 0.5, bottomY);
        ctx.lineTo(cx - width * 0.5, bottomY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {import('../entities/Obstacle.js').Obstacle} obs
     * @param {object} theme
     * @param {number} beatEnergy
     */
    _drawPillar(ctx, obs, theme, beatEnergy) {
        ctx.save();
        const left = obs.x - obs.width * 0.5;
        const grad = ctx.createLinearGradient(left, obs.topY, left + obs.width, obs.bottomY);
        grad.addColorStop(0, theme.secondary);
        grad.addColorStop(1, '#22103f');

        ctx.fillStyle = grad;
        ctx.strokeStyle = '#ffc2ec';
        ctx.lineWidth = 2;
        ctx.shadowColor = theme.secondary;
        ctx.shadowBlur = 12 + beatEnergy * 8;

        ctx.beginPath();
        ctx.roundRect(left, obs.topY, obs.width, obs.height, [6, 6, 0, 0]);
        ctx.fill();
        ctx.stroke();

        // Inner neon chevron bars
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        for (let y = obs.topY + 14; y < obs.bottomY - 12; y += 20) {
            ctx.fillRect(left + 7, y, obs.width - 14, 4);
        }
        ctx.restore();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {import('../entities/Obstacle.js').Obstacle} obs
     * @param {object} theme
     * @param {number} songTime
     */
    _drawOverheadLaser(ctx, obs, theme, songTime) {
        ctx.save();
        const left = obs.x - obs.width * 0.5;
        const beamHeight = obs.height;
        const pulse = 0.75 + 0.25 * Math.sin(songTime * 18);

        // Ceiling emitter beam descending to slide clearance line
        const grad = ctx.createLinearGradient(left, obs.topY, left, obs.bottomY);
        grad.addColorStop(0, 'rgba(255, 46, 151, 0.15)');
        grad.addColorStop(0.75, theme.secondary);
        grad.addColorStop(1, '#ffffff');

        ctx.fillStyle = grad;
        ctx.shadowColor = theme.secondary;
        ctx.shadowBlur = 16;
        ctx.fillRect(left + 8, obs.topY, obs.width - 16, beamHeight);

        // Bottom emitter bumper bar
        ctx.fillStyle = '#fff0fa';
        ctx.beginPath();
        ctx.roundRect(left, obs.bottomY - 14, obs.width, 14, 5);
        ctx.fill();

        // Subtle clearance indicator beneath laser
        ctx.globalAlpha = 0.4 * pulse;
        ctx.strokeStyle = theme.primary;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(left + 4, GROUND_Y - 18);
        ctx.lineTo(left + obs.width - 4, GROUND_Y - 18);
        ctx.stroke();

        ctx.restore();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {import('../entities/Obstacle.js').Obstacle} obs
     * @param {object} theme
     * @param {number} songTime
     * @param {number} beatEnergy
     */
    _drawPulseGate(ctx, obs, theme, songTime, beatEnergy) {
        ctx.save();
        const left = obs.x - obs.width * 0.5;

        ctx.fillStyle = 'rgba(255, 225, 86, 0.22)';
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 2.5;
        ctx.shadowColor = theme.accent;
        ctx.shadowBlur = 14 + beatEnergy * 10;

        ctx.beginPath();
        ctx.roundRect(left, obs.topY, obs.width, obs.height, 8);
        ctx.fill();
        ctx.stroke();

        // Animated dash chevron arrows inside gate
        const offset = (songTime * 30) % 24;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        for (let y = obs.topY + 24; y < obs.bottomY - 18; y += 30) {
            const cx = obs.x + ((offset > 12 ? 3 : -3));
            ctx.beginPath();
            ctx.moveTo(cx - 7, y - 6);
            ctx.lineTo(cx + 3, y);
            ctx.lineTo(cx - 7, y + 6);
            ctx.stroke();
        }
        ctx.restore();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} x
     * @param {number} y
     * @param {string} text
     * @param {object} theme
     */
    _drawActionHint(ctx, x, y, text, theme) {
        ctx.save();
        ctx.font = '800 13px system-ui, -apple-system, Segoe UI, sans-serif';
        const metrics = ctx.measureText(text);
        const padX = 10;
        const w = metrics.width + padX * 2;
        const h = 24;

        ctx.fillStyle = 'rgba(8, 12, 30, 0.85)';
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(x - w * 0.5, y - h * 0.5, w, h, 999);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = theme.accent;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, x, y + 0.5);
        ctx.restore();
    }

    /**
     * Procedural articulated runner silhouette supporting running, jumping, sliding, and dashing.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} x
     * @param {number} y
     * @param {import('../entities/Player.js').Player} player
     * @param {string} primary
     * @param {string} secondary
     * @param {boolean} isGhost
     * @param {number} [multiplier]
     */
    _drawRunnerPose(ctx, x, y, player, primary, secondary, isGhost, multiplier = 1) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(player.squashX, player.squashY);

        const activeColor = player.dashing ? '#ffe156' : primary;
        if (!isGhost) {
            ctx.shadowColor = multiplier >= 3 ? secondary : activeColor;
            ctx.shadowBlur = player.dashing ? 24 : multiplier >= 3 ? 18 : 12;
        }

        if (player.sliding) {
            // Low aerodynamic cyber-slide
            ctx.fillStyle = activeColor;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;

            // Torso reclined
            ctx.beginPath();
            ctx.roundRect(-24, -22, 34, 15, 6);
            ctx.fill();
            ctx.stroke();

            // Extended forward leg
            ctx.strokeStyle = activeColor;
            ctx.lineWidth = 6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(8, -12);
            ctx.lineTo(26, -6);
            ctx.stroke();

            // Head + glowing visor
            ctx.fillStyle = '#eaf7ff';
            ctx.beginPath();
            ctx.arc(-14, -24, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#091026';
            ctx.fillRect(-13, -27, 8, 4);
            ctx.restore();
            return;
        }

        if (player.state === 'idle') {
            // Upright relaxed breathing idle stance
            const bob = Math.sin(player.idleTime * 4.2) * 2.5;
            const armSway = Math.sin(player.idleTime * 2.8) * 3;

            // Back leg
            ctx.strokeStyle = secondary;
            ctx.lineWidth = 6;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(-4, -26 - bob);
            ctx.lineTo(-8, -13 - bob * 0.5);
            ctx.lineTo(-10, -2);
            ctx.stroke();

            // Front leg
            ctx.strokeStyle = activeColor;
            ctx.beginPath();
            ctx.moveTo(4, -26 - bob);
            ctx.lineTo(8, -13 - bob * 0.5);
            ctx.lineTo(9, -2);
            ctx.stroke();

            // Back arm
            ctx.strokeStyle = '#6f7cff';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(-6, -46 - bob);
            ctx.lineTo(-12 + armSway * 0.5, -31 - bob);
            ctx.stroke();

            // Torso
            ctx.fillStyle = activeColor;
            ctx.strokeStyle = '#f2fbff';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.roundRect(-10, -51 - bob, 20, 26, 6);
            ctx.fill();
            ctx.stroke();

            // Front arm
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(6, -46 - bob);
            ctx.lineTo(12 - armSway * 0.5, -31 - bob);
            ctx.stroke();

            // Head & glowing visor
            ctx.fillStyle = '#edf8ff';
            ctx.strokeStyle = activeColor;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(1, -61 - bob, 9.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#080e24';
            ctx.fillRect(-1, -64 - bob, 11, 5);
            ctx.fillStyle = activeColor;
            ctx.fillRect(1, -62.5 - bob, 8, 2);

            ctx.restore();
            return;
        }

        const isJumping = player.state === 'jumping';
        const rising = isJumping && player.vy < 0;
        const stride = isJumping ? (rising ? 0.95 : -0.65) : Math.sin(player.runCycle);
        const lift = isJumping ? (rising ? 8 : 3) : Math.abs(Math.cos(player.runCycle)) * 4;
        const lean = player.dashing ? 0.34 : isJumping ? (rising ? 0.08 : 0.24) : 0.18;

        ctx.rotate(lean);

        // Back leg
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-2, -26 - lift);
        ctx.lineTo(-8 - stride * 12, -13 - lift * 0.5);
        ctx.lineTo(-14 - stride * 16, -2);
        ctx.stroke();

        // Back arm
        ctx.strokeStyle = '#6f7cff';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-2, -46 - lift);
        ctx.lineTo(-12 + stride * 10, -34 - lift);
        ctx.stroke();

        // Torso
        ctx.fillStyle = activeColor;
        ctx.strokeStyle = '#f2fbff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-10, -51 - lift, 20, 26, 6);
        ctx.fill();
        ctx.stroke();

        // Front leg
        ctx.strokeStyle = activeColor;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(4, -26 - lift);
        ctx.lineTo(10 + stride * 12, -13 - lift * 0.5);
        ctx.lineTo(6 + stride * 16, -2);
        ctx.stroke();

        // Leading arm
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(5, -46 - lift);
        ctx.lineTo(15 - stride * 10, -35 - lift);
        ctx.stroke();

        // Head & cyber visor
        ctx.fillStyle = '#edf8ff';
        ctx.strokeStyle = activeColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(3, -61 - lift, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#080e24';
        ctx.fillRect(1, -64 - lift, 11, 5);
        ctx.fillStyle = activeColor;
        ctx.fillRect(3, -62.5 - lift, 8, 2);

        ctx.restore();
    }
}
