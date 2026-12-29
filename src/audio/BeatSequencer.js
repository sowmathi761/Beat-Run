/**
 * Precision Web Audio lookahead beat sequencer & visual equalizer clock.
 * Locks musical playback and gameplay scroll time together, with a smooth
 * monotonic delta-time fallback when audio is muted or unavailable.
 */

const STEPS_PER_BEAT = 4; // 16th-note grid
const LOOKAHEAD_SEC = 0.12;
const SPECTRUM_BAR_COUNT = 28;

export class BeatSequencer {
    /**
     * @param {import('./AudioEngine.js').AudioEngine} audioEngine
     * @param {import('../core/EventBus.js').EventBus} eventBus
     */
    constructor(audioEngine, eventBus) {
        this._audio = audioEngine;
        this._events = eventBus;

        this._track = null;
        this._bpm = 120;
        this._beatDuration = 0.5;
        this._stepDuration = 0.125;

        this._playing = false;
        this._paused = false;

        this._startAudioTime = 0;
        this._songTime = 0;
        this._lastAudioCheckTime = 0;

        this._nextStepIndex = 0;
        this._lastEmittedBeat = -1;
        this._lastVisualStep = -1;
        this._beatEnergy = 0;

        /** @type {Float32Array} */
        this._spectrum = new Float32Array(SPECTRUM_BAR_COUNT);
    }

    /**
     * Load a track configuration and reset playback state.
     * @param {object} track
     */
    loadTrack(track) {
        this._track = track;
        this._bpm = track.bpm;
        this._beatDuration = 60 / this._bpm;
        this._stepDuration = this._beatDuration / STEPS_PER_BEAT;
        this.reset();
    }

    /**
     * Reset song cursor and spectrum levels to zero.
     */
    reset() {
        this._playing = false;
        this._paused = false;
        this._songTime = 0;
        this._startAudioTime = 0;
        this._lastAudioCheckTime = 0;
        this._nextStepIndex = 0;
        this._lastEmittedBeat = -1;
        this._lastVisualStep = -1;
        this._beatEnergy = 0;
        this._spectrum.fill(0);
    }

    /**
     * Start playback from the beginning (or after reset).
     */
    start() {
        this.reset();
        this._playing = true;
        this._paused = false;

        if (this._audio.isRunning()) {
            const now = this._audio.getCurrentTime();
            this._startAudioTime = now + 0.05;
            this._lastAudioCheckTime = now;
        }
    }

    /**
     * Pause beat progression and audio scheduling.
     */
    pause() {
        if (!this._playing || this._paused) return;
        this._paused = true;
    }

    /**
     * Resume playback from exact paused songTime.
     */
    resume() {
        if (!this._playing || !this._paused) return;
        this._paused = false;
        if (this._audio.isRunning()) {
            const now = this._audio.getCurrentTime();
            this._startAudioTime = now - this._songTime;
            this._lastAudioCheckTime = now;
            this._nextStepIndex = Math.max(0, Math.floor(this._songTime / this._stepDuration) + 1);
        }
    }

    /**
     * Stop playback completely.
     */
    stop() {
        this._playing = false;
        this._paused = false;
    }

    /**
     * Advance song clock, schedule upcoming audio steps, and decay equalizer energy.
     * @param {number} dt Frame delta time in seconds
     */
    update(dt) {
        // Decay beat energy and visual spectrum bars smoothly every frame
        this._beatEnergy = Math.max(0, this._beatEnergy - dt * 3.4);
        for (let i = 0; i < this._spectrum.length; i++) {
            this._spectrum[i] = Math.max(0.06, this._spectrum[i] - dt * 2.2);
        }

        if (!this._playing || this._paused || !this._track) {
            return;
        }

        const audioActive = this._audio.isRunning();
        if (audioActive) {
            const audioNow = this._audio.getCurrentTime();
            if (this._startAudioTime === 0) {
                this._startAudioTime = audioNow - this._songTime;
            }
            if (audioNow > this._lastAudioCheckTime) {
                this._songTime = Math.max(0, audioNow - this._startAudioTime);
                this._lastAudioCheckTime = audioNow;
            } else {
                this._songTime += dt;
            }

            this._scheduleAudioSteps(audioNow);
        } else {
            this._songTime += dt;
        }

        this._updateVisualBeats();
    }

    /**
     * Idle menu animation update for visual equalizer preview.
     * @param {number} dt
     * @param {number} nowSec
     */
    updateIdlePreview(dt, nowSec) {
        this._beatEnergy = Math.max(0, this._beatEnergy - dt * 2.6);
        const phase = (nowSec % this._beatDuration) / this._beatDuration;
        if (phase < 0.08 && this._beatEnergy < 0.4) {
            this._beatEnergy = 0.72;
            this._pulseSpectrum('kick');
        }
        for (let i = 0; i < this._spectrum.length; i++) {
            const wave = 0.14 + 0.12 * Math.sin(nowSec * 3.2 + i * 0.42);
            this._spectrum[i] = Math.max(wave, this._spectrum[i] - dt * 1.8);
        }
    }

    /**
     * @returns {number} Current song time in seconds
     */
    getSongTime() {
        return this._songTime;
    }

    /**
     * @returns {number} Current fractional beat index
     */
    getCurrentBeat() {
        return this._songTime / this._beatDuration;
    }

    /**
     * @returns {number} Beat duration in seconds
     */
    getBeatDuration() {
        return this._beatDuration;
    }

    /**
     * @returns {number} Fractional progress within the current beat [0, 1)
     */
    getBeatPhase() {
        const beat = this.getCurrentBeat();
        return beat - Math.floor(beat);
    }

    /**
     * @returns {number} Current visual beat pulse intensity [0, 1]
     */
    getBeatEnergy() {
        return this._beatEnergy;
    }

    /**
     * @returns {Float32Array} Normalized 0..1 spectrum bar heights
     */
    getSpectrum() {
        return this._spectrum;
    }

    /**
     * Distance in seconds from the current song time to the nearest 1/2 beat grid line.
     * Useful for rewarding on-beat jumps, slides, and dashes.
     * @returns {number}
     */
    getNearestHalfBeatOffset() {
        const halfBeat = this._beatDuration * 0.5;
        const nearest = Math.round(this._songTime / halfBeat) * halfBeat;
        return Math.abs(this._songTime - nearest);
    }

    /**
     * Schedule Web Audio notes inside the lookahead horizon.
     * @param {number} audioNow
     */
    _scheduleAudioSteps(audioNow) {
        const horizonSongTime = this._songTime + LOOKAHEAD_SEC;
        while (this._nextStepIndex * this._stepDuration <= horizonSongTime) {
            const stepSongTime = this._nextStepIndex * this._stepDuration;
            const audioWhen = Math.max(audioNow, this._startAudioTime + stepSongTime);
            this._triggerAudioStep(this._nextStepIndex, audioWhen);
            this._nextStepIndex += 1;
        }
    }

    /**
     * Emit musical audio events for a 16th-note step index.
     * @param {number} stepIndex
     * @param {number} when
     */
    _triggerAudioStep(stepIndex, when) {
        const stepInBar = stepIndex % 16;
        const barIndex = Math.floor(stepIndex / 16);
        const progression = this._track.progression || [36, 43, 40, 41];
        const arpPattern = this._track.arpPattern || [0, 7, 12, 14, 12, 7, 10, 12];
        const rootMidi = progression[barIndex % progression.length];

        // 4-on-the-floor kick on every quarter beat (steps 0, 4, 8, 12)
        if (stepInBar % 4 === 0) {
            this._audio.playKick(when);
        }

        // Snare on beats 2 and 4 (steps 4, 12)
        if (stepInBar === 4 || stepInBar === 12) {
            this._audio.playSnare(when);
        }

        // Crisp 8th / off-beat hi-hats
        if (stepInBar % 2 === 0) {
            this._audio.playHiHat(when, stepInBar % 4 === 2);
        }

        // Driving octave synth bass on off-beats and downbeats
        if (stepInBar % 2 === 0) {
            const bassMidi = stepInBar % 4 === 2 ? rootMidi + 12 : rootMidi;
            this._audio.playBass(when, bassMidi, this._stepDuration * 1.75);
        }

        // Melodic synth arp on 8th-note steps
        if (stepInBar % 2 === 0) {
            const arpOffset = arpPattern[(stepInBar / 2) % arpPattern.length];
            this._audio.playArp(when, rootMidi + 24 + arpOffset, this._stepDuration * 1.6);
        }
    }

    /**
     * Sync visual spectrum pulses and 'beat' events precisely to current songTime.
     */
    _updateVisualBeats() {
        const currentStep = Math.floor(this._songTime / this._stepDuration);
        if (currentStep > this._lastVisualStep) {
            this._lastVisualStep = currentStep;
            const stepInBar = currentStep % 16;

            if (stepInBar % 4 === 0) {
                this._beatEnergy = 1.0;
                this._pulseSpectrum('kick');
            } else if (stepInBar % 4 === 2) {
                this._beatEnergy = Math.max(this._beatEnergy, 0.55);
                this._pulseSpectrum('hat');
            }
            if (stepInBar === 4 || stepInBar === 12) {
                this._pulseSpectrum('snare');
            }
        }

        const currentBeat = Math.floor(this.getCurrentBeat());
        if (currentBeat > this._lastEmittedBeat) {
            this._lastEmittedBeat = currentBeat;
            this._events.emit('beat', {
                beatIndex: currentBeat,
                songTime: this._songTime,
                isDownbeat: currentBeat % 4 === 0,
            });
        }
    }

    /**
     * @param {'kick' | 'snare' | 'hat'} source
     */
    _pulseSpectrum(source) {
        const len = this._spectrum.length;
        for (let i = 0; i < len; i++) {
            const norm = i / (len - 1);
            if (source === 'kick' && norm < 0.35) {
                this._spectrum[i] = Math.max(this._spectrum[i], 0.92 - norm * 0.9);
            } else if (source === 'snare' && norm >= 0.3 && norm <= 0.72) {
                this._spectrum[i] = Math.max(this._spectrum[i], 0.78 - Math.abs(norm - 0.5) * 0.8);
            } else if (source === 'hat' && norm > 0.55) {
                this._spectrum[i] = Math.max(this._spectrum[i], 0.5 + Math.random() * 0.25);
            }
        }
    }
}
