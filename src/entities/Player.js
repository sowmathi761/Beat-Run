import { GROUND_Y, PLAYER_PHYSICS, PLAYER_X } from '../config/constants.js';

/**
 * Runner character physics, movement actions (jump, double-jump, slide, fast-fall, dash),
 * hitbox computation, and procedural animation state.
 */
export class Player {
    constructor() {
        this.reset();
    }

    /**
     * Restore runner to initial starting state.
     */
    reset() {
        this.x = PLAYER_X;
        this.y = GROUND_Y; // Bottom foot coordinate
        this.vy = 0;
        this.onGround = true;

        this.jumpsRemaining = PLAYER_PHYSICS.maxJumps;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;

        this.sliding = false;
        this.slideTimer = 0;

        this.dashing = false;
        this.dashTimer = 0;
        this.dashCooldownTimer = 0;

        this.health = PLAYER_PHYSICS.maxHealth;
        this.maxHealth = PLAYER_PHYSICS.maxHealth;
        this.invulnTimer = 0;

        // Explicit animation state: 'idle' | 'running' | 'jumping' | 'sliding' | 'dashing'
        this.state = 'idle';

        // Visual animation properties
        this.idleTime = 0;
        this.runCycle = 0;
        this.squashX = 1;
        this.squashY = 1;
        /** @type {Array<{ x: number, y: number, alpha: number }>} */
        this.afterimages = [];
        /** @type {Array<{ x: number, y: number }>} */
        this.ribbonTrail = [];
        this._afterimageAccum = 0;
    }

    /**
     * Request a jump (buffered briefly if just before landing).
     */
    requestJump() {
        this.jumpBufferTimer = PLAYER_PHYSICS.jumpBufferTime;
    }

    /**
     * Attempt to trigger a Beat Dash.
     * @returns {boolean} True if dash started
     */
    tryDash() {
        if (this.dashing || this.dashCooldownTimer > 0) return false;
        this.dashing = true;
        this.dashTimer = PLAYER_PHYSICS.dashDuration;
        this.dashCooldownTimer = PLAYER_PHYSICS.dashCooldown;
        this.sliding = false;
        this.slideTimer = 0;
        // Briefly stabilize vertical velocity during dash for crisp gate smashes
        if (!this.onGround && this.vy > 0) {
            this.vy = Math.min(this.vy, 90);
        }
        this.squashX = 1.28;
        this.squashY = 0.78;
        return true;
    }

    /**
     * Trigger a ground slide or airborne fast-fall.
     */
    startSlide() {
        if (this.onGround && !this.dashing) {
            if (!this.sliding) {
                this.squashX = 1.22;
                this.squashY = 0.72;
            }
            this.sliding = true;
            this.slideTimer = PLAYER_PHYSICS.slideDuration;
        }
    }

    /**
     * Gentle breathing/bob animation used while on the menu or waiting to run.
     * Keeps the runner consistently anchored at PLAYER_X, GROUND_Y.
     * @param {number} dt
     * @param {number} beatEnergy
     */
    updateIdle(dt, beatEnergy = 0) {
        this.x = PLAYER_X;
        this.y = GROUND_Y;
        this.vy = 0;
        this.onGround = true;
        this.sliding = false;
        this.dashing = false;
        this.state = 'idle';
        this.idleTime += dt;

        // Subtle beat-synced squash & stretch recovery
        const targetSquashY = 1 + beatEnergy * 0.04;
        const targetSquashX = 1 - beatEnergy * 0.025;
        this.squashX += (targetSquashX - this.squashX) * Math.min(1, dt * 10);
        this.squashY += (targetSquashY - this.squashY) * Math.min(1, dt * 10);

        // Keep scarf ribbon gently waving behind the idle runner
        const anchorY = this.y - 48;
        this.ribbonTrail.unshift({ x: this.x - 8, y: anchorY });
        for (let i = 1; i < this.ribbonTrail.length; i++) {
            this.ribbonTrail[i].x -= 140 * dt;
            this.ribbonTrail[i].y += Math.sin(this.idleTime * 5 + i * 0.6) * 26 * dt;
        }
        if (this.ribbonTrail.length > 10) {
            this.ribbonTrail.length = 10;
        }
    }

    /**
     * Update physics, timers, and animation state.
     * @param {number} dt
     * @param {boolean} slideHeld
     * @param {number} scrollSpeed
     * @returns {{ jumped: boolean, doubleJumped: boolean, landed: boolean }}
     */
    update(dt, slideHeld, scrollSpeed) {
        const events = { jumped: false, doubleJumped: false, landed: false };

        if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
        if (this.dashCooldownTimer > 0) this.dashCooldownTimer = Math.max(0, this.dashCooldownTimer - dt);
        if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

        if (this.onGround) {
            this.coyoteTimer = PLAYER_PHYSICS.coyoteTime;
            this.jumpsRemaining = PLAYER_PHYSICS.maxJumps;
        } else {
            this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
        }

        // Execute buffered jump if allowed
        if (this.jumpBufferTimer > 0) {
            if (this.onGround || this.coyoteTimer > 0) {
                this.vy = PLAYER_PHYSICS.jumpVelocity;
                this.onGround = false;
                this.coyoteTimer = 0;
                this.jumpsRemaining = PLAYER_PHYSICS.maxJumps - 1;
                this.jumpBufferTimer = 0;
                this.sliding = false;
                this.slideTimer = 0;
                this.squashX = 0.82;
                this.squashY = 1.24;
                events.jumped = true;
            } else if (this.jumpsRemaining > 0) {
                this.vy = PLAYER_PHYSICS.doubleJumpVelocity;
                this.jumpsRemaining -= 1;
                this.jumpBufferTimer = 0;
                this.sliding = false;
                this.squashX = 0.84;
                this.squashY = 1.2;
                events.doubleJumped = true;
            }
        }

        // Dash timer
        if (this.dashing) {
            this.dashTimer -= dt;
            this._afterimageAccum += dt;
            if (this._afterimageAccum >= 0.032) {
                this._afterimageAccum = 0;
                this.afterimages.push({ x: this.x, y: this.y, alpha: 0.72 });
            }
            if (this.dashTimer <= 0) {
                this.dashing = false;
            }
        }

        // Slide timer & holding slide on ground
        if (this.sliding) {
            if (!slideHeld) {
                this.slideTimer -= dt;
                if (this.slideTimer <= 0) {
                    this.sliding = false;
                }
            }
        } else if (this.onGround && slideHeld && !this.dashing) {
            this.sliding = true;
            this.slideTimer = PLAYER_PHYSICS.slideDuration;
        }

        // Vertical physics
        if (!this.onGround) {
            const gravScale = this.dashing ? 0.35 : slideHeld ? PLAYER_PHYSICS.fastFallMultiplier : 1;
            this.vy += PLAYER_PHYSICS.gravity * gravScale * dt;
            this.y += this.vy * dt;

            if (this.y >= GROUND_Y) {
                this.y = GROUND_Y;
                this.vy = 0;
                this.onGround = true;
                this.jumpsRemaining = PLAYER_PHYSICS.maxJumps;
                this.squashX = 1.2;
                this.squashY = 0.8;
                events.landed = true;
                if (slideHeld && !this.dashing) {
                    this.sliding = true;
                    this.slideTimer = PLAYER_PHYSICS.slideDuration;
                }
            }
        }

        // Smooth squash & stretch recovery
        this.squashX += (1 - this.squashX) * Math.min(1, dt * 14);
        this.squashY += (1 - this.squashY) * Math.min(1, dt * 14);

        // Advance run cycle
        if (this.onGround && !this.sliding) {
            this.runCycle += dt * (scrollSpeed / 36);
        } else {
            this.runCycle += dt * 4;
        }

        // Fade afterimages
        for (let i = this.afterimages.length - 1; i >= 0; i--) {
            const ghost = this.afterimages[i];
            ghost.x -= scrollSpeed * dt * 0.7;
            ghost.alpha -= dt * 3.8;
            if (ghost.alpha <= 0) {
                this.afterimages.splice(i, 1);
            }
        }

        // Update trailing scarf ribbon
        const anchorY = this.y - (this.sliding ? 22 : 48);
        this.ribbonTrail.unshift({ x: this.x - 8, y: anchorY });
        for (let i = 1; i < this.ribbonTrail.length; i++) {
            this.ribbonTrail[i].x -= scrollSpeed * dt * 0.42;
            this.ribbonTrail[i].y += Math.sin(this.runCycle * 1.3 + i * 0.6) * 28 * dt;
        }
        if (this.ribbonTrail.length > 12) {
            this.ribbonTrail.length = 12;
        }

        // Keep explicit animation state in sync with physics
        if (this.dashing) {
            this.state = 'dashing';
        } else if (!this.onGround) {
            this.state = 'jumping';
        } else if (this.sliding) {
            this.state = 'sliding';
        } else {
            this.state = 'running';
        }

        return events;
    }

    /**
     * Apply obstacle collision damage if not invulnerable.
     * @returns {boolean} True if damage was applied
     */
    takeDamage() {
        if (this.invulnTimer > 0) return false;
        this.health = Math.max(0, this.health - 1);
        this.invulnTimer = PLAYER_PHYSICS.invulnerabilityDuration;
        this.squashX = 0.76;
        this.squashY = 1.25;
        return true;
    }

    /**
     * Restore 1 shield up to maxHealth.
     * @returns {boolean} True if healed
     */
    healOne() {
        if (this.health >= this.maxHealth) return false;
        this.health += 1;
        return true;
    }

    /**
     * Axis-aligned collision hitbox (slightly forgiving relative to visual silhouette).
     * @returns {{ left: number, right: number, top: number, bottom: number, centerX: number, centerY: number }}
     */
    getHitbox() {
        const w = this.sliding ? PLAYER_PHYSICS.slideWidth * 0.76 : PLAYER_PHYSICS.width * 0.72;
        const h = this.sliding ? PLAYER_PHYSICS.slideHeight * 0.85 : PLAYER_PHYSICS.height * 0.88;
        const left = this.x - w * 0.5;
        const bottom = this.y - 2;
        const top = bottom - h;
        return {
            left,
            right: left + w,
            top,
            bottom,
            centerX: this.x,
            centerY: (top + bottom) * 0.5,
        };
    }

    /**
     * @returns {boolean}
     */
    isInvulnerable() {
        return this.invulnTimer > 0;
    }
}
