/**
 * Manages neon spark particles, expanding beat shockwave rings, and floating timing labels.
 */
export class ParticleSystem {
    constructor() {
        /** @type {Array<{ x: number, y: number, vx: number, vy: number, size: number, color: string, life: number, maxLife: number, gravity: number }>} */
        this.particles = [];
        /** @type {Array<{ x: number, y: number, radius: number, maxRadius: number, color: string, life: number, maxLife: number, lineWidth: number }>} */
        this.rings = [];
        /** @type {Array<{ x: number, y: number, vy: number, text: string, color: string, life: number, maxLife: number, scale: number }>} */
        this.texts = [];
    }

    clear() {
        this.particles.length = 0;
        this.rings.length = 0;
        this.texts.length = 0;
    }

    /**
     * @param {number} x
     * @param {number} y
     * @param {string} color
     * @param {number} [count]
     * @param {number} [speed]
     * @param {number} [gravity]
     */
    emitBurst(x, y, color, count = 14, speed = 260, gravity = 480) {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
            const mag = speed * (0.45 + Math.random() * 0.75);
            const maxLife = 0.28 + Math.random() * 0.28;
            this.particles.push({
                x,
                y,
                vx: Math.cos(angle) * mag,
                vy: Math.sin(angle) * mag - 40,
                size: 2.5 + Math.random() * 3.5,
                color,
                life: maxLife,
                maxLife,
                gravity,
            });
        }
    }

    /**
     * @param {number} x
     * @param {number} y
     * @param {string} color
     * @param {number} [maxRadius]
     */
    emitRing(x, y, color, maxRadius = 64) {
        this.rings.push({
            x,
            y,
            radius: 10,
            maxRadius,
            color,
            life: 0.34,
            maxLife: 0.34,
            lineWidth: 3.5,
        });
    }

    /**
     * @param {number} x
     * @param {number} y
     * @param {string} text
     * @param {string} color
     */
    emitFloatingText(x, y, text, color) {
        this.texts.push({
            x,
            y,
            vy: -68,
            text,
            color,
            life: 0.65,
            maxLife: 0.65,
            scale: 1,
        });
    }

    /**
     * @param {number} dt
     */
    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.life -= dt;
            if (p.life <= 0) {
                this.particles.splice(i, 1);
                continue;
            }
            p.vy += p.gravity * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
        }

        for (let i = this.rings.length - 1; i >= 0; i--) {
            const r = this.rings[i];
            r.life -= dt;
            if (r.life <= 0) {
                this.rings.splice(i, 1);
                continue;
            }
            const progress = 1 - r.life / r.maxLife;
            r.radius = 10 + (r.maxRadius - 10) * (1 - Math.pow(1 - progress, 2));
        }

        for (let i = this.texts.length - 1; i >= 0; i--) {
            const t = this.texts[i];
            t.life -= dt;
            if (t.life <= 0) {
                this.texts.splice(i, 1);
                continue;
            }
            t.y += t.vy * dt;
            t.vy *= Math.max(0, 1 - dt * 2.2);
        }
    }
}
