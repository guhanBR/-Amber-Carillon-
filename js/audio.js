/**
 * Procedural Web Audio API sound effects & atmospheric temple music engine.
 * Zero external audio dependencies — works reliably offline and online.
 */
(function (global) {
  "use strict";

  class RuinsAudio {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.muted = false;
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicPlaying = false;
      this.urgentMode = false;
      this.currentLevel = 1;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.24;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.55;
      this.sfxGain.connect(this.masterGain);
    }

    ensureResumed() {
      this.init();
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      this.ensureResumed();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(
          this.muted ? 0 : 0.7,
          this.ctx.currentTime,
          0.03
        );
      }
      return this.muted;
    }

    setUrgent(isUrgent) {
      this.urgentMode = isUrgent;
    }

    startMusic(levelId = 1) {
      this.currentLevel = levelId;
      this.ensureResumed();
      if (!this.ctx) return;
      if (this.musicPlaying) return;

      this.musicPlaying = true;
      this.musicStep = 0;

      const scales = {
        1: [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 440.0, 392.0], // D minor pentatonic
        2: [261.63, 311.13, 349.23, 392.0, 466.16, 523.25, 392.0, 311.13], // C minor mysterious
        3: [246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 369.99, 329.63]  // B minor intense
      };

      const tick = () => {
        if (!this.musicPlaying) return;
        const intervalMs = this.urgentMode ? 280 : 410;

        if (this.ctx && this.ctx.state === "running" && !this.muted) {
          const notes = scales[this.currentLevel] || scales[1];
          const note = notes[this.musicStep % notes.length];
          const now = this.ctx.currentTime;

          // Plucked ancient harp / kalimba tone
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(note, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(0.16, now + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
          osc.connect(gain);
          gain.connect(this.musicGain);
          osc.start(now);
          osc.stop(now + 0.4);

          // Low temple drone / pulse every 4 beats
          if (this.musicStep % 4 === 0) {
            const bass = this.ctx.createOscillator();
            const bassGain = this.ctx.createGain();
            bass.type = "sine";
            bass.frequency.setValueAtTime(note * 0.25, now);
            bassGain.gain.setValueAtTime(0.001, now);
            bassGain.gain.exponentialRampToValueAtTime(0.2, now + 0.08);
            bassGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
            bass.connect(bassGain);
            bassGain.connect(this.musicGain);
            bass.start(now);
            bass.stop(now + 1.2);
          }

          this.musicStep += 1;
        }

        this.musicTimer = setTimeout(tick, intervalMs);
      };

      tick();
    }

    stopMusic() {
      this.musicPlaying = false;
      if (this.musicTimer) {
        clearTimeout(this.musicTimer);
        this.musicTimer = null;
      }
    }

    _playTone(freq, duration, type = "sine", volume = 0.2, slideTo = null, delay = 0) {
      this.ensureResumed();
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      }

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    _playNoise(duration, volume = 0.2, filterFreq = 420) {
      this.ensureResumed();
      if (!this.ctx || this.muted) return;
      const sampleRate = this.ctx.sampleRate;
      const bufferSize = Math.floor(sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }

      const source = this.ctx.createBufferSource();
      source.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = filterFreq;

      const gain = this.ctx.createGain();
      gain.gain.value = volume;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      source.start();
    }

    playClick() {
      this._playTone(540, 0.07, "triangle", 0.14, 680);
    }

    playStep() {
      this._playTone(135 + Math.random() * 25, 0.045, "triangle", 0.05, 80);
    }

    playMarkSafe() {
      this._playTone(523.25, 0.13, "sine", 0.18, 659.25);
      this._playTone(783.99, 0.16, "triangle", 0.14, null, 0.05);
    }

    playMarkDanger() {
      this._playTone(240, 0.14, "sawtooth", 0.12, 165);
    }

    playTrapReveal() {
      this._playTone(340, 0.11, "square", 0.11, 220);
      this._playTone(220, 0.16, "sawtooth", 0.12, 140, 0.08);
    }

    playErase() {
      this._playTone(380, 0.08, "sine", 0.1, 260);
    }

    playPickup() {
      this._playTone(587.33, 0.12, "triangle", 0.2);
      this._playTone(739.99, 0.12, "triangle", 0.2, null, 0.07);
      this._playTone(880.0, 0.2, "sine", 0.22, null, 0.14);
    }

    playRockWarning() {
      this._playTone(110, 0.24, "sine", 0.09, 85);
    }

    playRockImpact() {
      this._playNoise(0.28, 0.34, 340);
      this._playTone(95, 0.22, "triangle", 0.22, 42);
    }

    playTileCollapse() {
      this._playNoise(0.22, 0.22, 600);
      this._playTone(220, 0.22, "sawtooth", 0.12, 75);
    }

    playHurt() {
      this._playNoise(0.2, 0.28, 850);
      this._playTone(190, 0.25, "sawtooth", 0.24, 65);
    }

    playLevelComplete() {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((n, idx) => {
        this._playTone(n, 0.28, "triangle", 0.2, null, idx * 0.09);
      });
    }

    playGameOver() {
      const notes = [329.63, 293.66, 246.94, 196.0];
      notes.forEach((n, idx) => {
        this._playTone(n, 0.32, "sawtooth", 0.14, n * 0.92, idx * 0.14);
      });
    }
  }

  global.RuinsAudio = new RuinsAudio();
})(window);
