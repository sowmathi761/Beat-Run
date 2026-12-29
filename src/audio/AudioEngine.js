/**
 * Web Audio API sound engine handling master mixing, WAV SFX preloading,
 * procedural fallback SFX, and musical instrument synthesis for BeatSequencer.
 */

const SFX_PATHS = Object.freeze({
    jump: 'assets/audio/jump.wav',
    dash: 'assets/audio/dash.wav',
    orb: 'assets/audio/orb.wav',
    hit: 'assets/audio/hit.wav',
    victory: 'assets/audio/victory.wav',
});

/**
 * Convert MIDI note number to frequency in Hz.
 * @param {number} midi
 * @returns {number}
 */
function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
}

export class AudioEngine {
    constructor() {
        /** @type {AudioContext | null} */
        this.ctx = null;
        this._masterGain = null;
        this._musicGain = null;
        this._sfxGain = null;
        this._compressor = null;
        /** @type {AudioBuffer | null} */
        this._noiseBuffer = null;
        /** @type {Map<string, AudioBuffer>} */
        this._sfxBuffers = new Map();
        this._preloading = false;
        this._muted = false;
        this._volume = 0.75;
    }

    /**
     * Initialize AudioContext lazily (must be called or resumed inside user gesture).
     * @returns {boolean} True if Web Audio is available
     */
    init() {
        if (this.ctx) return true;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;

        this.ctx = new AudioCtx();
        this._compressor = this.ctx.createDynamicsCompressor();
        this._compressor.threshold.value = -14;
        this._compressor.knee.value = 18;
        this._compressor.ratio.value = 6;
        this._compressor.attack.value = 0.003;
        this._compressor.release.value = 0.16;

        this._masterGain = this.ctx.createGain();
        this._musicGain = this.ctx.createGain();
        this._sfxGain = this.ctx.createGain();

        this._musicGain.gain.value = 0.65;
        this._sfxGain.gain.value = 0.85;

        this._musicGain.connect(this._compressor);
        this._sfxGain.connect(this._compressor);
        this._compressor.connect(this._masterGain);
        this._masterGain.connect(this.ctx.destination);

        this._noiseBuffer = this._createNoiseBuffer(0.5);
        this._applyMasterGain();
        this.preloadSfx();
        return true;
    }

    /**
     * Unlock/resume AudioContext inside a user interaction.
     */
    async unlock() {
        if (!this.init()) return;
        if (this.ctx.state === 'suspended') {
            try {
                await this.ctx.resume();
            } catch {
                // Ignore if blocked in automated or headless environments.
            }
        }
    }

    /**
     * Preload WAV sound effects from assets/audio/.
     */
    async preloadSfx() {
        if (!this.ctx || this._preloading) return;
        this._preloading = true;

        await Promise.all(
            Object.entries(SFX_PATHS).map(async ([name, url]) => {
                try {
                    const response = await fetch(url);
                    if (!response.ok) return;
                    const arrayBuffer = await response.arrayBuffer();
                    const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
                    this._sfxBuffers.set(name, audioBuffer);
                } catch {
                    // Procedural synthesis fallback remains active if WAV fails to load.
                }
            }),
        );
    }

    /**
     * @param {boolean} muted
     */
    setMuted(muted) {
        this._muted = Boolean(muted);
        this._applyMasterGain();
    }

    /**
     * @param {number} volume 0..1
     */
    setVolume(volume) {
        this._volume = Math.min(1, Math.max(0, volume));
        this._applyMasterGain();
    }

    /**
     * @returns {boolean}
     */
    isMuted() {
        return this._muted;
    }

    /**
     * @returns {number}
     */
    getVolume() {
        return this._volume;
    }

    /**
     * @returns {number}
     */
    getCurrentTime() {
        return this.ctx ? this.ctx.currentTime : 0;
    }

    /**
     * @returns {boolean}
     */
    isRunning() {
        return Boolean(this.ctx && this.ctx.state === 'running');
    }

    /**
     * Play a named sound effect ('jump', 'doubleJump', 'dash', 'orb', 'perfect', 'hit', 'victory').
     * @param {string} name
     */
    playSfx(name) {
        if (this._muted || !this.ctx || this.ctx.state !== 'running') return;

        const mappedBufferKey = name === 'perfect' ? 'orb' : name === 'doubleJump' ? 'jump' : name;
        const buffer = this._sfxBuffers.get(mappedBufferKey);

        if (buffer) {
            const src = this.ctx.createBufferSource();
            src.buffer = buffer;
            if (name === 'doubleJump') src.playbackRate.value = 1.24;
            if (name === 'perfect') src.playbackRate.value = 1.18;
            src.connect(this._sfxGain);
            src.start(this.ctx.currentTime);
            return;
        }

        this._playSynthSfx(name);
    }

    /**
     * Schedule a punchy kick drum at exact AudioContext timestamp.
     * @param {number} when
     */
    playKick(when) {
        if (!this.ctx || !this._musicGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(135, when);
        osc.frequency.exponentialRampToValueAtTime(42, when + 0.11);

        gain.gain.setValueAtTime(0.001, when);
        gain.gain.linearRampToValueAtTime(0.85, when + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.001, when + 0.22);

        osc.connect(gain);
        gain.connect(this._musicGain);
        osc.start(when);
        osc.stop(when + 0.24);
    }

    /**
     * Schedule a crisp snare hit at exact AudioContext timestamp.
     * @param {number} when
     */
    playSnare(when) {
        if (!this.ctx || !this._musicGain || !this._noiseBuffer) return;

        const noise = this.ctx.createBufferSource();
        noise.buffer = this._noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(1100, when);

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.38, when);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, when + 0.14);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this._musicGain);
        noise.start(when);
        noise.stop(when + 0.15);

        const body = this.ctx.createOscillator();
        const bodyGain = this.ctx.createGain();
        body.type = 'triangle';
        body.frequency.setValueAtTime(200, when);
        body.frequency.exponentialRampToValueAtTime(105, when + 0.07);
        bodyGain.gain.setValueAtTime(0.32, when);
        bodyGain.gain.exponentialRampToValueAtTime(0.001, when + 0.09);

        body.connect(bodyGain);
        bodyGain.connect(this._musicGain);
        body.start(when);
        body.stop(when + 0.1);
    }

    /**
     * Schedule a tight hi-hat tick.
     * @param {number} when
     * @param {boolean} [accent]
     */
    playHiHat(when, accent = false) {
        if (!this.ctx || !this._musicGain || !this._noiseBuffer) return;
        const src = this.ctx.createBufferSource();
        src.buffer = this._noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(6200, when);

        const gain = this.ctx.createGain();
        const peak = accent ? 0.16 : 0.09;
        const decay = accent ? 0.07 : 0.035;
        gain.gain.setValueAtTime(peak, when);
        gain.gain.exponentialRampToValueAtTime(0.001, when + decay);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this._musicGain);
        src.start(when);
        src.stop(when + decay + 0.01);
    }

    /**
     * Schedule a warm lowpass synth bass note.
     * @param {number} when
     * @param {number} midi
     * @param {number} duration
     */
    playBass(when, midi, duration) {
        if (!this.ctx || !this._musicGain) return;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(midiToFreq(midi), when);

        filter.type = 'lowpass';
        filter.Q.value = 3.2;
        filter.frequency.setValueAtTime(520, when);
        filter.frequency.exponentialRampToValueAtTime(140, when + duration);

        gain.gain.setValueAtTime(0.001, when);
        gain.gain.linearRampToValueAtTime(0.28, when + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, when + duration);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this._musicGain);
        osc.start(when);
        osc.stop(when + duration + 0.02);
    }

    /**
     * Schedule a bright synth arpeggio pluck.
     * @param {number} when
     * @param {number} midi
     * @param {number} duration
     */
    playArp(when, midi, duration) {
        if (!this.ctx || !this._musicGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(midiToFreq(midi), when);

        gain.gain.setValueAtTime(0.001, when);
        gain.gain.linearRampToValueAtTime(0.16, when + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, when + duration);

        osc.connect(gain);
        gain.connect(this._musicGain);
        osc.start(when);
        osc.stop(when + duration + 0.02);
    }

    _applyMasterGain() {
        if (!this.ctx || !this._masterGain) return;
        const target = this._muted ? 0 : this._volume;
        this._masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    }

    /**
     * @param {number} seconds
     * @returns {AudioBuffer}
     */
    _createNoiseBuffer(seconds) {
        const length = Math.floor(this.ctx.sampleRate * seconds);
        const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        return buffer;
    }

    /**
     * Procedural fallback SFX when WAV buffers are not yet decoded.
     * @param {string} name
     */
    _playSynthSfx(name) {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this._sfxGain);

        if (name === 'jump' || name === 'doubleJump') {
            const base = name === 'doubleJump' ? 390 : 280;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(base, now);
            osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.11);
            gain.gain.setValueAtTime(0.24, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
            osc.start(now);
            osc.stop(now + 0.14);
        } else if (name === 'dash') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(420, now);
            osc.frequency.exponentialRampToValueAtTime(110, now + 0.15);
            gain.gain.setValueAtTime(0.22, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            osc.start(now);
            osc.stop(now + 0.17);
        } else if (name === 'orb' || name === 'perfect') {
            const freq = name === 'perfect' ? 1046.5 : 880;
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now);
            osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.08);
            gain.gain.setValueAtTime(0.22, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
            osc.start(now);
            osc.stop(now + 0.15);
        } else if (name === 'hit') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
            osc.start(now);
            osc.stop(now + 0.21);
        } else if (name === 'victory') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.setValueAtTime(659.25, now + 0.09);
            osc.frequency.setValueAtTime(783.99, now + 0.18);
            osc.frequency.setValueAtTime(1046.5, now + 0.27);
            gain.gain.setValueAtTime(0.24, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
            osc.start(now);
            osc.stop(now + 0.56);
        }
    }
}
