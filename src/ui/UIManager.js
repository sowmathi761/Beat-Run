import { GAME_STATES, PLAYER_PHYSICS } from '../config/constants.js';

/**
 * Manages DOM HUD updates, track selection cards, menu/pause/result overlays,
 * and UI control callbacks.
 */
export class UIManager {
    /**
     * @param {object} callbacks
     */
    constructor(callbacks) {
        this._callbacks = callbacks;

        this._hud = document.getElementById('hud');
        this._shieldsEl = document.getElementById('hud-shields');
        this._levelBadgeEl = document.getElementById('hud-level-badge');
        this._trackLabelEl = document.getElementById('hud-track-name');
        this._bpmLabelEl = document.getElementById('hud-bpm');
        this._playerStatusEl = document.getElementById('hud-player-status');
        this._progressFillEl = document.getElementById('hud-progress-fill');
        this._progressTextEl = document.getElementById('hud-progress-text');
        this._timerEl = document.getElementById('hud-timer');
        this._beatDotEl = document.getElementById('hud-beat-dot');
        this._scoreEl = document.getElementById('hud-score');
        this._comboEl = document.getElementById('hud-combo');
        this._multEl = document.getElementById('hud-mult');
        this._muteBtn = document.getElementById('btn-hud-mute');
        this._pauseBtn = document.getElementById('btn-hud-pause');

        this._menuOverlay = document.getElementById('menu-overlay');
        this._pauseOverlay = document.getElementById('pause-overlay');
        this._resultOverlay = document.getElementById('result-overlay');

        this._trackGrid = document.getElementById('track-grid');
        this._endlessToggle = document.getElementById('toggle-endless');
        this._menuMuteToggle = document.getElementById('toggle-mute');
        this._menuSoundBtn = document.getElementById('btn-menu-sound');
        this._motionToggle = document.getElementById('toggle-motion');
        this._volumeSlider = document.getElementById('input-volume');
        this._startBtn = document.getElementById('btn-start');

        this._resumeBtn = document.getElementById('btn-resume');
        this._pauseRestartBtn = document.getElementById('btn-pause-restart');
        this._pauseMenuBtn = document.getElementById('btn-pause-menu');

        this._resultBadge = document.getElementById('result-badge');
        this._resultTitle = document.getElementById('result-title');
        this._resultSubtitle = document.getElementById('result-subtitle');
        this._resultFeedback = document.getElementById('result-feedback');
        this._resultRank = document.getElementById('result-rank');
        this._resultNewBest = document.getElementById('result-new-best');
        this._statScore = document.getElementById('stat-score');
        this._statAccuracy = document.getElementById('stat-accuracy');
        this._statCombo = document.getElementById('stat-combo');
        this._statPerfect = document.getElementById('stat-perfect');
        this._retryBtn = document.getElementById('btn-retry');
        this._resultMenuBtn = document.getElementById('btn-result-menu');

        this._selectedTrackId = null;
        this._tracks = [];
        this._getRecord = () => null;

        this._bindEvents();
    }

    /**
     * Render track cards and synchronize UI settings controls.
     * @param {Array<object>} tracks
     * @param {string} selectedTrackId
     * @param {{ muted: boolean, volume: number, reducedMotion: boolean, endlessMode: boolean }} settings
     * @param {(recordKey: string) => object | null} getRecord
     */
    initMenu(tracks, selectedTrackId, settings, getRecord) {
        this._tracks = tracks;
        this._selectedTrackId = selectedTrackId;
        this._getRecord = getRecord;

        if (this._endlessToggle) this._endlessToggle.checked = settings.endlessMode;
        if (this._menuMuteToggle) this._menuMuteToggle.checked = settings.muted;
        if (this._motionToggle) this._motionToggle.checked = settings.reducedMotion;
        if (this._volumeSlider) this._volumeSlider.value = String(Math.round(settings.volume * 100));

        this._syncMuteIcon(settings.muted);
        this.renderTrackCards();
    }

    /**
     * Rebuild track selection cards with saved personal bests.
     */
    renderTrackCards() {
        if (!this._trackGrid) return;
        const endless = Boolean(this._endlessToggle && this._endlessToggle.checked);
        this._trackGrid.innerHTML = '';

        for (const track of this._tracks) {
            const recordKey = endless ? `${track.id}:endless` : track.id;
            const record = this._getRecord(recordKey);

            const card = document.createElement('button');
            card.type = 'button';
            card.className = `track-card${track.id === this._selectedTrackId ? ' selected' : ''}`;
            card.style.setProperty('--track-accent', track.theme.primary);
            card.dataset.trackId = track.id;

            const bestHtml = record && record.bestScore > 0
                ? `<span class="track-best">Best: ${record.bestScore.toLocaleString()} (${record.bestRank})</span>`
                : '<span class="track-best muted">No record yet</span>';

            card.innerHTML = `
                <div class="track-card-top">
                    <span class="track-difficulty">${track.difficulty}</span>
                    <span class="track-bpm">${track.bpm} BPM</span>
                </div>
                <div class="track-title">${track.title}</div>
                <div class="track-subtitle">${track.subtitle}</div>
                <div class="track-card-bottom">${bestHtml}</div>
            `;

            card.addEventListener('click', () => {
                this._selectedTrackId = track.id;
                this.renderTrackCards();
                this._callbacks.onSelectTrack?.(track.id);
            });

            this._trackGrid.appendChild(card);
        }
    }

    /**
     * Show/hide overlays based on active game state.
     * @param {string} state
     */
    setScreenState(state) {
        this._menuOverlay?.classList.toggle('hidden', state !== GAME_STATES.MENU);
        this._pauseOverlay?.classList.toggle('hidden', state !== GAME_STATES.PAUSED);
        const showResult = state === GAME_STATES.GAME_OVER || state === GAME_STATES.VICTORY;
        this._resultOverlay?.classList.toggle('hidden', !showResult);
        this._hud?.classList.toggle('hidden', state === GAME_STATES.MENU);
    }

    /**
     * Update live in-game HUD counters cleanly.
     * @param {object} hudState
     */
    updateHUD(hudState) {
        if (this._levelBadgeEl) {
            this._levelBadgeEl.textContent = `LVL ${hudState.levelNumber}/${hudState.totalLevels}`;
        }
        if (this._trackLabelEl) this._trackLabelEl.textContent = hudState.trackTitle;
        if (this._bpmLabelEl) this._bpmLabelEl.textContent = `${hudState.bpm} BPM`;
        if (this._playerStatusEl) {
            this._playerStatusEl.textContent = hudState.playerState.toUpperCase();
            this._playerStatusEl.dataset.state = hudState.playerState;
        }
        if (this._timerEl) {
            const totalSec = Math.max(0, Math.floor(hudState.elapsedSec || 0));
            const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
            const secs = String(totalSec % 60).padStart(2, '0');
            this._timerEl.textContent = `${mins}:${secs}`;
        }

        if (this._shieldsEl) {
            const pips = this._shieldsEl.children;
            if (pips.length !== PLAYER_PHYSICS.maxHealth) {
                this._shieldsEl.innerHTML = '';
                for (let i = 0; i < PLAYER_PHYSICS.maxHealth; i++) {
                    const pip = document.createElement('span');
                    pip.className = 'shield-pip';
                    this._shieldsEl.appendChild(pip);
                }
            }
            for (let i = 0; i < this._shieldsEl.children.length; i++) {
                this._shieldsEl.children[i].classList.toggle('active', i < hudState.health);
            }
        }

        if (this._progressFillEl && this._progressTextEl) {
            if (hudState.endlessMode) {
                const waveProgress = ((hudState.currentBeat % 32) / 32) * 100;
                this._progressFillEl.style.width = `${waveProgress.toFixed(1)}%`;
                this._progressTextEl.textContent = `ENDLESS • WAVE ${hudState.endlessWave}`;
            } else {
                const pct = Math.min(100, Math.max(0, hudState.progress * 100));
                this._progressFillEl.style.width = `${pct.toFixed(1)}%`;
                this._progressTextEl.textContent = `${Math.floor(pct)}%`;
            }
        }

        if (this._beatDotEl) {
            const scale = 1 + hudState.beatEnergy * 0.45;
            this._beatDotEl.style.transform = `scale(${scale.toFixed(2)})`;
            this._beatDotEl.style.opacity = String(0.55 + hudState.beatEnergy * 0.45);
        }

        if (this._scoreEl) this._scoreEl.textContent = hudState.score.toLocaleString();
        if (this._comboEl) this._comboEl.textContent = `${hudState.combo} COMBO`;
        if (this._multEl) {
            this._multEl.textContent = `x${hudState.multiplier}`;
            this._multEl.classList.toggle('fever', hudState.multiplier >= 3);
        }
    }

    /**
     * Populate the Victory / Game Over result modal.
     * @param {object} summary
     */
    showResults(summary) {
        const isVictory = summary.victory;
        if (this._resultBadge) {
            this._resultBadge.textContent = isVictory ? 'STAGE COMPLETE' : 'SHIELD DEPLETED';
            this._resultBadge.className = `result-badge ${isVictory ? 'victory' : 'gameover'}`;
        }
        if (this._resultTitle) {
            this._resultTitle.textContent = isVictory ? 'SYNCHRONIZED!' : 'RUN INTERRUPTED';
        }
        if (this._resultSubtitle) {
            this._resultSubtitle.textContent = `Level ${summary.levelNumber}: ${summary.trackTitle} • ${summary.endlessMode ? 'Endless Flow' : `${summary.bpm} BPM`}`;
        }
        if (this._resultFeedback) {
            const messages = {
                S: 'Flawless rhythm mastery! You stayed locked to every beat.',
                A: 'Awesome flow! Just a few tight hits away from Rank S.',
                B: 'Solid run! Watch the approaching beat rings for higher accuracy.',
                C: 'Good effort! Try timing jumps and slides with the beat pulse.',
                D: 'Keep practicing! Level 1 Training helps build your rhythm.',
            };
            this._resultFeedback.textContent = messages[summary.rank] || messages.D;
        }
        if (this._resultRank) {
            this._resultRank.textContent = summary.rank;
            this._resultRank.dataset.rank = summary.rank;
        }
        if (this._resultNewBest) {
            this._resultNewBest.classList.toggle('hidden', !summary.isNewBest);
        }
        if (this._statScore) this._statScore.textContent = summary.score.toLocaleString();
        if (this._statAccuracy) this._statAccuracy.textContent = `${summary.accuracy}%`;
        if (this._statCombo) this._statCombo.textContent = String(summary.maxCombo);
        if (this._statPerfect) this._statPerfect.textContent = String(summary.perfectHits);
    }

    /**
     * @param {boolean} muted
     */
    syncAudioState(muted) {
        if (this._menuMuteToggle) this._menuMuteToggle.checked = muted;
        this._syncMuteIcon(muted);
    }

    /**
     * @param {boolean} muted
     */
    _syncMuteIcon(muted) {
        if (this._muteBtn) {
            this._muteBtn.textContent = muted ? '🔇' : '🔊';
            this._muteBtn.setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio');
            this._muteBtn.classList.toggle('muted', muted);
        }
        if (this._menuSoundBtn) {
            this._menuSoundBtn.textContent = muted ? '🔇 SOUND OFF' : '🔊 SOUND ON';
            this._menuSoundBtn.setAttribute('aria-pressed', String(muted));
            this._menuSoundBtn.classList.toggle('muted', muted);
        }
    }

    _bindEvents() {
        this._startBtn?.addEventListener('click', () => {
            this._callbacks.onStartRun?.();
        });

        this._endlessToggle?.addEventListener('change', (e) => {
            this._callbacks.onToggleEndless?.(e.target.checked);
            this.renderTrackCards();
        });

        this._menuMuteToggle?.addEventListener('change', (e) => {
            this._callbacks.onToggleMute?.(e.target.checked);
        });

        this._menuSoundBtn?.addEventListener('click', () => {
            this._callbacks.onToggleMute?.();
        });

        this._motionToggle?.addEventListener('change', (e) => {
            this._callbacks.onToggleReducedMotion?.(e.target.checked);
        });

        this._volumeSlider?.addEventListener('input', (e) => {
            this._callbacks.onVolumeChange?.(Number(e.target.value) / 100);
        });

        this._muteBtn?.addEventListener('click', () => {
            this._callbacks.onToggleMute?.();
        });

        this._pauseBtn?.addEventListener('click', () => {
            this._callbacks.onTogglePause?.();
        });

        this._resumeBtn?.addEventListener('click', () => {
            this._callbacks.onTogglePause?.();
        });

        this._pauseRestartBtn?.addEventListener('click', () => {
            this._callbacks.onRestartRun?.();
        });

        this._pauseMenuBtn?.addEventListener('click', () => {
            this._callbacks.onReturnMenu?.();
        });

        this._retryBtn?.addEventListener('click', () => {
            this._callbacks.onRestartRun?.();
        });

        this._resultMenuBtn?.addEventListener('click', () => {
            this._callbacks.onReturnMenu?.();
        });
    }
}
