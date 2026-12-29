import {
    GAME_STATES,
    PLAYER_X,
    SCORING,
    TIMING_WINDOWS,
} from './src/config/constants.js';
import { EventBus } from './src/core/EventBus.js';
import { GameLoop } from './src/core/GameLoop.js';
import { InputManager } from './src/core/InputManager.js';
import { StorageManager } from './src/core/StorageManager.js';
import { AudioEngine } from './src/audio/AudioEngine.js';
import { BeatSequencer } from './src/audio/BeatSequencer.js';
import { TrackCatalog } from './src/levels/TrackCatalog.js';
import { BeatmapGenerator } from './src/levels/BeatmapGenerator.js';
import { Player } from './src/entities/Player.js';
import { ParticleSystem } from './src/entities/ParticleSystem.js';
import { Renderer } from './src/rendering/Renderer.js';
import { UIManager } from './src/ui/UIManager.js';

/**
 * Top-level Beat Runner game coordinator.
 * Connects input, audio beat clock, physics/entities, renderer, and UI overlays.
 */
class BeatRunnerGame {
    constructor() {
        this._canvas = document.getElementById('game-canvas');
        this._stage = document.getElementById('game-stage');
        this._touchControlsEl = document.getElementById('touch-controls');

        this._events = new EventBus();
        this._storage = new StorageManager();
        this._audio = new AudioEngine();
        this._sequencer = new BeatSequencer(this._audio, this._events);
        this._catalog = new TrackCatalog();
        this._input = new InputManager();
        this._player = new Player();
        this._particles = new ParticleSystem();
        this._renderer = new Renderer(this._canvas);

        this._settings = this._storage.getSettings();
        this._audio.setMuted(this._settings.muted);
        this._audio.setVolume(this._settings.volume);

        this._state = GAME_STATES.MENU;
        this._selectedTrack = this._catalog.getAll()[0];
        this._sequencer.loadTrack(this._selectedTrack);

        this._obstacles = [];
        this._orbs = [];
        this._generatedUntilBeat = 0;
        this._endlessPhraseOffset = 0;
        this._endlessWave = 1;

        this._score = 0;
        this._combo = 0;
        this._maxCombo = 0;
        this._perfectHits = 0;
        this._timingPoints = 0;
        this._totalJudgedOrbs = 0;
        this._damageTaken = 0;
        this._lastSurvivalBeat = 0;

        this._ui = new UIManager({
            onSelectTrack: (trackId) => this._selectTrack(trackId),
            onStartRun: () => this.startRun(),
            onToggleEndless: (enabled) => {
                this._settings.endlessMode = enabled;
                this._storage.updateSettings({ endlessMode: enabled });
            },
            onToggleMute: (forcedValue) => this._toggleMute(forcedValue),
            onToggleReducedMotion: (enabled) => {
                this._settings.reducedMotion = enabled;
                this._storage.updateSettings({ reducedMotion: enabled });
            },
            onVolumeChange: (volume) => {
                this._settings.volume = volume;
                this._audio.setVolume(volume);
                this._storage.updateSettings({ volume });
            },
            onTogglePause: () => this.togglePause(),
            onRestartRun: () => this.startRun(),
            onReturnMenu: () => this.returnToMenu(),
        });

        this._loop = new GameLoop(
            (dt, now) => this._update(dt, now),
            () => this._render(),
        );

        this._bindInputs();
        this._bindEvents();
        this._init();
    }

    async _init() {
        await this._catalog.loadFromManifest();
        this._selectedTrack = this._catalog.getById(this._selectedTrack.id);
        this._sequencer.loadTrack(this._selectedTrack);

        this._ui.initMenu(
            this._catalog.getAll(),
            this._selectedTrack.id,
            this._settings,
            (recordKey) => this._storage.getTrackRecord(recordKey),
        );
        this._ui.setScreenState(GAME_STATES.MENU);

        if (window.ResizeObserver && this._stage) {
            const observer = new ResizeObserver(() => this._renderer.resize());
            observer.observe(this._stage);
        }
        window.addEventListener('resize', this._renderer.resize);
        window.addEventListener('orientationchange', this._renderer.resize);

        this._loop.start();
    }

    _bindInputs() {
        this._input.attach(() => this._state === GAME_STATES.PLAYING);

        // Bind mobile / pointer touch buttons
        this._input.bindControlElement(document.getElementById('btn-touch-jump'), 'jump');
        this._input.bindControlElement(document.getElementById('btn-touch-slide'), 'slide');
        this._input.bindControlElement(document.getElementById('btn-touch-dash'), 'dash');

        // Also allow tapping directly on the canvas to jump during active runs
        this._canvas.addEventListener('pointerdown', (event) => {
            if (this._state !== GAME_STATES.PLAYING) return;
            event.preventDefault();
            this._input.triggerAction('jump', 'canvas-tap');
        });
        window.addEventListener('pointerup', () => {
            this._input.releaseAction('jump', 'canvas-tap');
        });

        this._input.onAction((action) => {
            if (action === 'pause') {
                if (this._state === GAME_STATES.PLAYING || this._state === GAME_STATES.PAUSED) {
                    this.togglePause();
                }
                return;
            }

            if (action === 'restart') {
                if (
                    this._state === GAME_STATES.PLAYING ||
                    this._state === GAME_STATES.PAUSED ||
                    this._state === GAME_STATES.GAME_OVER ||
                    this._state === GAME_STATES.VICTORY
                ) {
                    this.startRun();
                }
                return;
            }

            if (action === 'jump' && (this._state === GAME_STATES.GAME_OVER || this._state === GAME_STATES.VICTORY)) {
                return;
            }
        });

        // Support Enter key to start/retry cleanly from Menu or Results
        window.addEventListener('keydown', (event) => {
            if (event.code !== 'Enter') return;
            if (this._state === GAME_STATES.MENU) {
                event.preventDefault();
                this.startRun();
            } else if (this._state === GAME_STATES.GAME_OVER || this._state === GAME_STATES.VICTORY) {
                event.preventDefault();
                this.startRun();
            }
        });
    }

    _bindEvents() {
        this._events.on('beat', ({ beatIndex }) => {
            if (this._state !== GAME_STATES.PLAYING) return;
            if (beatIndex > this._lastSurvivalBeat) {
                this._lastSurvivalBeat = beatIndex;
                this._score += SCORING.survivalPerBeat * this._getMultiplier();
            }
        });
    }

    /**
     * @param {string} trackId
     */
    _selectTrack(trackId) {
        this._selectedTrack = this._catalog.getById(trackId);
        this._sequencer.loadTrack(this._selectedTrack);
    }

    /**
     * @param {boolean} [forcedValue]
     */
    _toggleMute(forcedValue) {
        const nextMuted = typeof forcedValue === 'boolean' ? forcedValue : !this._settings.muted;
        this._settings.muted = nextMuted;
        this._audio.setMuted(nextMuted);
        this._storage.updateSettings({ muted: nextMuted });
        this._ui.syncAudioState(nextMuted);
    }

    /**
     * Start or restart a gameplay run on the currently selected track.
     */
    async startRun() {
        await this._audio.unlock();
        this._input.clearState();
        this._player.reset();
        this._particles.clear();

        this._score = 0;
        this._combo = 0;
        this._maxCombo = 0;
        this._perfectHits = 0;
        this._timingPoints = 0;
        this._totalJudgedOrbs = 0;
        this._damageTaken = 0;
        this._lastSurvivalBeat = 0;
        this._endlessWave = 1;

        this._sequencer.loadTrack(this._selectedTrack);

        if (this._settings.endlessMode) {
            const initialChunk = BeatmapGenerator.generateRange(this._selectedTrack, 0, 48, 0, true);
            this._obstacles = initialChunk.obstacles;
            this._orbs = initialChunk.orbs;
            this._generatedUntilBeat = initialChunk.generatedUntilBeat;
            this._endlessPhraseOffset = 6;
        } else {
            const map = BeatmapGenerator.generateTrack(this._selectedTrack);
            this._obstacles = map.obstacles;
            this._orbs = map.orbs;
            this._generatedUntilBeat = map.generatedUntilBeat;
        }

        this._state = GAME_STATES.PLAYING;
        this._ui.setScreenState(GAME_STATES.PLAYING);
        this._touchControlsEl?.classList.remove('hidden');
        this._sequencer.start();
        this._loop.resetTiming();
    }

    togglePause() {
        if (this._state === GAME_STATES.PLAYING) {
            this._state = GAME_STATES.PAUSED;
            this._sequencer.pause();
            this._ui.setScreenState(GAME_STATES.PAUSED);
        } else if (this._state === GAME_STATES.PAUSED) {
            this._state = GAME_STATES.PLAYING;
            this._input.clearState();
            this._sequencer.resume();
            this._ui.setScreenState(GAME_STATES.PLAYING);
            this._loop.resetTiming();
        }
    }

    returnToMenu() {
        this._sequencer.stop();
        this._player.reset();
        this._particles.clear();
        this._obstacles = [];
        this._orbs = [];
        this._state = GAME_STATES.MENU;
        this._touchControlsEl?.classList.add('hidden');
        this._ui.renderTrackCards();
        this._ui.setScreenState(GAME_STATES.MENU);
    }

    /**
     * Main update tick.
     * @param {number} dt
     * @param {number} now
     */
    _update(dt, now) {
        this._renderer.updateEffects(dt);

        if (this._state === GAME_STATES.MENU) {
            this._sequencer.updateIdlePreview(dt, now / 1000);
            this._player.updateIdle(dt, this._sequencer.getBeatEnergy());
            this._particles.update(dt);
            return;
        }

        if (this._state !== GAME_STATES.PLAYING) {
            this._particles.update(dt);
            return;
        }

        let speedScale = 1;
        if (this._settings.endlessMode) {
            speedScale = Math.min(1.26, 1 + (this._endlessWave - 1) * 0.03);
        } else if (this._selectedTrack.difficultyRating >= 2) {
            // Subtle beat-section speed surge on Level 2 & 3 (keeps musical timing exact)
            const currentBeatPreview = this._sequencer.getCurrentBeat();
            const inSurge = (currentBeatPreview >= 64 && currentBeatPreview < 96)
                || (currentBeatPreview >= 128 && currentBeatPreview < 160);
            if (inSurge) {
                speedScale = this._selectedTrack.difficultyRating === 4
                    ? 1.15
                    : this._selectedTrack.difficultyRating === 3
                        ? 1.12
                        : 1.08;
            }
        }
        const activeScrollSpeed = this._selectedTrack.scrollSpeed * speedScale;

        // 1. Handle gameplay inputs
        if (this._input.consumeAction('jump')) {
            this._player.requestJump();
            this._rewardOnBeatAction();
        }
        if (this._input.consumeAction('slide')) {
            this._player.startSlide();
            this._rewardOnBeatAction();
        }
        if (this._input.consumeAction('dash')) {
            if (this._player.tryDash()) {
                this._audio.playSfx('dash');
                this._particles.emitBurst(
                    this._player.x - 10,
                    this._player.y - 34,
                    this._selectedTrack.theme.accent,
                    10,
                    220,
                    120,
                );
                this._rewardOnBeatAction();
            }
        }

        // 2. Advance beat clock & player physics
        this._sequencer.update(dt);
        const songTime = this._sequencer.getSongTime();
        const currentBeat = this._sequencer.getCurrentBeat();

        const slideHeld = this._input.isHeld('slide');
        const moveEvents = this._player.update(dt, slideHeld, activeScrollSpeed);

        if (moveEvents.jumped) {
            this._audio.playSfx('jump');
            this._particles.emitBurst(this._player.x, this._player.y, this._selectedTrack.theme.primary, 8, 170, 320);
        } else if (moveEvents.doubleJumped) {
            this._audio.playSfx('doubleJump');
            this._particles.emitRing(this._player.x, this._player.y - 12, this._selectedTrack.theme.primary, 48);
        }

        // 3. Stream Endless chunks if approaching generated horizon
        if (this._settings.endlessMode && currentBeat > this._generatedUntilBeat - 20) {
            const nextChunk = BeatmapGenerator.generateRange(
                this._selectedTrack,
                this._generatedUntilBeat,
                this._generatedUntilBeat + 32,
                this._endlessPhraseOffset,
                false,
            );
            this._obstacles.push(...nextChunk.obstacles);
            this._orbs.push(...nextChunk.orbs);
            this._generatedUntilBeat = nextChunk.generatedUntilBeat;
            this._endlessPhraseOffset += 4;
            this._endlessWave = 1 + Math.floor(currentBeat / 32);
        }

        // 4. Update & check Beat Orbs
        const playerBox = this._player.getHitbox();
        for (let i = this._orbs.length - 1; i >= 0; i--) {
            const orb = this._orbs[i];
            orb.update(songTime, activeScrollSpeed);

            if (!orb.collected && !orb.missed) {
                const dx = orb.x - playerBox.centerX;
                const dy = orb.y - playerBox.centerY;
                if (dx * dx + dy * dy <= orb.pickupRadius * orb.pickupRadius) {
                    this._collectOrb(orb, songTime);
                } else if (orb.x < PLAYER_X - 75) {
                    orb.missed = true;
                    this._totalJudgedOrbs += 1;
                }
            }

            if (orb.isOffscreenLeft() || orb.collected) {
                this._orbs.splice(i, 1);
            }
        }

        // 5. Update & check Obstacles
        for (let i = this._obstacles.length - 1; i >= 0; i--) {
            const obs = this._obstacles[i];
            obs.updatePosition(songTime, activeScrollSpeed);

            if (!obs.hit && !obs.shattered && this._boxesOverlap(playerBox, obs.getHitbox())) {
                if (obs.destructibleByDash && this._player.dashing) {
                    obs.shattered = true;
                    this._incrementCombo();
                    const pts = SCORING.dashSmash * this._getMultiplier();
                    this._score += pts;
                    this._perfectHits += 1;
                    this._audio.playSfx('perfect');
                    this._particles.emitBurst(obs.x, obs.bottomY - 60, this._selectedTrack.theme.accent, 20, 340, 420);
                    this._particles.emitFloatingText(obs.x, obs.topY + 20, `SMASH +${pts}`, this._selectedTrack.theme.accent);
                    this._renderer.triggerImpact(5, 0.14, this._selectedTrack.theme.accent, 0.16);
                } else if (this._player.takeDamage()) {
                    obs.hit = true;
                    this._damageTaken += 1;
                    this._combo = 0;
                    this._audio.playSfx('hit');
                    this._particles.emitBurst(this._player.x, playerBox.centerY, '#ff2e97', 18, 300, 500);
                    this._particles.emitFloatingText(this._player.x, this._player.y - 84, 'HIT!', '#ff5e7e');
                    this._renderer.triggerImpact(11, 0.25, '#ff2e97', 0.28);

                    if (this._player.health <= 0) {
                        this._finishRun(false);
                        return;
                    }
                }
            }

            if (!obs.hit && !obs.shattered && !obs.cleared && obs.x < PLAYER_X - 42) {
                obs.cleared = true;
                this._incrementCombo();
                const isSlide = obs.type === 'overhead_laser';
                const streakBonus = Math.min(200, this._combo * SCORING.streakBonusPerCombo);
                const pts = (50 + streakBonus) * this._getMultiplier();
                this._score += pts;
                this._particles.emitFloatingText(
                    this._player.x + 12,
                    this._player.y - (isSlide ? 56 : 86),
                    isSlide ? `CLEAN SLIDE! +${pts}` : `NICE JUMP! +${pts}`,
                    isSlide ? this._selectedTrack.theme.secondary : this._selectedTrack.theme.primary,
                );
                if (obs.isFinale && !this._obstacles.some((o) => o.isFinale && !o.cleared && !o.hit && !o.shattered && o !== obs)) {
                    this._score += SCORING.finalClearBonus;
                    this._particles.emitRing(this._player.x, this._player.y - 40, this._selectedTrack.theme.accent, 140);
                    this._particles.emitBurst(this._player.x, this._player.y - 40, this._selectedTrack.theme.accent, 26, 360, 260);
                    this._particles.emitFloatingText(
                        this._player.x + 24,
                        this._player.y - 120,
                        `FINAL CLEAR! +${SCORING.finalClearBonus}`,
                        this._selectedTrack.theme.accent,
                    );
                }
            }

            if (obs.isOffscreenLeft() || obs.shattered) {
                this._obstacles.splice(i, 1);
            }
        }

        this._particles.update(dt);

        // 6. Check Standard Track Victory
        if (!this._settings.endlessMode && currentBeat >= this._selectedTrack.durationBeats) {
            this._finishRun(true);
            return;
        }

        // 7. Update HUD
        const allTracks = this._catalog.getAll();
        const levelNumber = Math.max(1, allTracks.findIndex((t) => t.id === this._selectedTrack.id) + 1);
        this._ui.updateHUD({
            levelNumber,
            totalLevels: allTracks.length,
            trackTitle: this._selectedTrack.title,
            bpm: this._selectedTrack.bpm,
            playerState: this._player.state,
            elapsedSec: songTime,
            health: this._player.health,
            progress: currentBeat / this._selectedTrack.durationBeats,
            currentBeat,
            endlessMode: this._settings.endlessMode,
            endlessWave: this._endlessWave,
            beatEnergy: this._sequencer.getBeatEnergy(),
            score: this._score,
            combo: this._combo,
            multiplier: this._getMultiplier(),
        });
    }

    /**
     * Reward player for initiating an action tightly synced to the half-beat grid.
     */
    _rewardOnBeatAction() {
        const delta = this._sequencer.getNearestHalfBeatOffset();
        if (delta <= TIMING_WINDOWS.great) {
            const mult = this._getMultiplier();
            this._score += SCORING.onBeatBonus * mult;
            this._particles.emitRing(this._player.x, this._player.y - 6, this._selectedTrack.theme.primary, 42);
        }
    }

    /**
     * Grade BeatOrb pickup accuracy and award combo/score/healing.
     * @param {import('./src/entities/BeatOrb.js').BeatOrb} orb
     * @param {number} songTime
     */
    _collectOrb(orb, songTime) {
        orb.collected = true;
        this._totalJudgedOrbs += 1;

        const delta = Math.abs(songTime - orb.targetTime);
        let label = 'GOOD';
        let basePts = SCORING.good;
        let weight = 0.65;
        let color = '#2effb2';
        let sfx = 'orb';

        if (delta <= TIMING_WINDOWS.perfect) {
            label = 'PERFECT!';
            basePts = SCORING.perfect;
            weight = 1.0;
            color = this._selectedTrack.theme.accent;
            sfx = 'perfect';
            this._perfectHits += 1;
        } else if (delta <= TIMING_WINDOWS.great) {
            label = 'GREAT';
            basePts = SCORING.great;
            weight = 0.82;
            color = this._selectedTrack.theme.primary;
        }

        this._timingPoints += weight;
        this._incrementCombo();
        const points = basePts * this._getMultiplier();
        this._score += points;

        this._audio.playSfx(sfx);
        this._particles.emitBurst(orb.x, orb.y, color, 10, 210, 140);
        this._particles.emitRing(orb.x, orb.y, color, 44);
        this._particles.emitFloatingText(orb.x, orb.y - 18, `${label} +${points}`, color);
    }

    _incrementCombo() {
        this._combo += 1;
        this._maxCombo = Math.max(this._maxCombo, this._combo);
        if (this._combo > 0 && this._combo % SCORING.healEveryCombo === 0) {
            if (this._player.healOne()) {
                this._particles.emitFloatingText(this._player.x, this._player.y - 96, '+1 SHIELD!', '#2effb2');
            }
        }
    }

    /**
     * @returns {number}
     */
    _getMultiplier() {
        for (const tier of SCORING.multipliers) {
            if (this._combo >= tier.minCombo) return tier.value;
        }
        return 1;
    }

    /**
     * End the run cleanly, compute rank, persist record, and open results overlay.
     * @param {boolean} victory
     */
    _finishRun(victory) {
        this._sequencer.stop();
        this._touchControlsEl?.classList.add('hidden');
        this._state = victory ? GAME_STATES.VICTORY : GAME_STATES.GAME_OVER;

        if (victory) {
            this._audio.playSfx('victory');
        }

        const accuracy = this._totalJudgedOrbs > 0
            ? Math.round((this._timingPoints / this._totalJudgedOrbs) * 100)
            : 100;
        const rank = this._computeRank(victory, accuracy);
        const recordKey = this._settings.endlessMode
            ? `${this._selectedTrack.id}:endless`
            : this._selectedTrack.id;

        const isNewBest = this._storage.saveTrackRecord(recordKey, {
            score: this._score,
            accuracy,
            maxCombo: this._maxCombo,
            rank,
        });

        const allTracks = this._catalog.getAll();
        const levelNumber = Math.max(1, allTracks.findIndex((t) => t.id === this._selectedTrack.id) + 1);
        this._ui.showResults({
            victory,
            levelNumber,
            trackTitle: this._selectedTrack.title,
            bpm: this._selectedTrack.bpm,
            endlessMode: this._settings.endlessMode,
            score: this._score,
            accuracy,
            maxCombo: this._maxCombo,
            perfectHits: this._perfectHits,
            rank,
            isNewBest,
        });
        this._ui.setScreenState(this._state);
    }

    /**
     * @param {boolean} victory
     * @param {number} accuracy
     * @returns {string}
     */
    _computeRank(victory, accuracy) {
        if (!victory && !this._settings.endlessMode) {
            return accuracy >= 80 ? 'B' : accuracy >= 55 ? 'C' : 'D';
        }
        if (accuracy >= 92 && (this._damageTaken === 0 || accuracy >= 96)) return 'S';
        if (accuracy >= 82) return 'A';
        if (accuracy >= 68) return 'B';
        if (accuracy >= 50) return 'C';
        return 'D';
    }

    /**
     * @param {{ left: number, right: number, top: number, bottom: number }} a
     * @param {{ left: number, right: number, top: number, bottom: number }} b
     * @returns {boolean}
     */
    _boxesOverlap(a, b) {
        return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    }

    _render() {
        this._renderer.render({
            track: this._selectedTrack,
            songTime: this._sequencer.getSongTime(),
            beatEnergy: this._sequencer.getBeatEnergy(),
            spectrum: this._sequencer.getSpectrum(),
            obstacles: this._obstacles,
            orbs: this._orbs,
            player: this._player,
            particles: this._particles,
            multiplier: this._getMultiplier(),
            reducedMotion: this._settings.reducedMotion,
        });
    }
}

window.addEventListener('DOMContentLoaded', () => {
    new BeatRunnerGame();
});
