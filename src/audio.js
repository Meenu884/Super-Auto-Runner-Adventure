/**
 * Web Audio API procedural sound effects and upbeat melody engine.
 * Works offline and on file:// without external audio files.
 */
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.sfxMuted = false;
      this.musicMuted = false;
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicActive = false;
      this.tempoScale = 1;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playTone({ freq, endFreq = null, type = 'sine', duration = 0.12, gain = 0.15, delay = 0 }) {
      if (this.sfxMuted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
      }
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(gain, start + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(env);
      env.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    }

    jump(big = false) {
      this.playTone({
        freq: big ? 360 : 310,
        endFreq: big ? 760 : 620,
        type: 'triangle',
        duration: 0.15,
        gain: 0.16
      });
    }

    twirl() {
      this.playTone({ freq: 520, endFreq: 880, type: 'sine', duration: 0.12, gain: 0.14 });
      this.playTone({ freq: 760, endFreq: 1040, type: 'triangle', duration: 0.1, gain: 0.1, delay: 0.05 });
    }

    vault() {
      this.playTone({ freq: 420, endFreq: 820, type: 'sine', duration: 0.11, gain: 0.13 });
    }

    coin() {
      this.playTone({ freq: 987.77, type: 'sine', duration: 0.07, gain: 0.12 });
      this.playTone({ freq: 1318.51, type: 'sine', duration: 0.16, gain: 0.12, delay: 0.06 });
    }

    pinkCoin(count) {
      const base = 660 + count * 65;
      this.playTone({ freq: base, type: 'triangle', duration: 0.09, gain: 0.16 });
      this.playTone({ freq: base * 1.25, type: 'triangle', duration: 0.11, gain: 0.15, delay: 0.07 });
      this.playTone({ freq: base * 1.5, type: 'sine', duration: 0.22, gain: 0.16, delay: 0.14 });
    }

    spring() {
      this.playTone({ freq: 240, endFreq: 960, type: 'sine', duration: 0.24, gain: 0.18 });
    }

    stomp() {
      this.playTone({ freq: 220, endFreq: 520, type: 'square', duration: 0.09, gain: 0.09 });
      this.playTone({ freq: 580, endFreq: 760, type: 'triangle', duration: 0.09, gain: 0.11, delay: 0.04 });
    }

    powerup() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this.playTone({ freq: n, type: 'triangle', duration: 0.14, gain: 0.14, delay: i * 0.06 });
      });
    }

    bubble() {
      this.playTone({ freq: 340, endFreq: 680, type: 'sine', duration: 0.22, gain: 0.13 });
      this.playTone({ freq: 680, endFreq: 460, type: 'sine', duration: 0.18, gain: 0.1, delay: 0.16 });
    }

    hurt() {
      this.playTone({ freq: 320, endFreq: 130, type: 'sawtooth', duration: 0.22, gain: 0.11 });
    }

    win() {
      const fanfare = [
        [523.25, 0, 0.12],
        [659.25, 0.11, 0.12],
        [783.99, 0.22, 0.12],
        [1046.5, 0.34, 0.32],
        [880, 0.56, 0.12],
        [1046.5, 0.68, 0.42]
      ];
      fanfare.forEach(([f, d, dur]) => {
        this.playTone({ freq: f, type: 'triangle', duration: dur, gain: 0.16, delay: d });
      });
    }

    setTempoScale(scale) {
      this.tempoScale = scale;
    }

    startMusic() {
      if (this.musicActive) return;
      this.musicActive = true;
      this.ensureContext();
      this.scheduleNextBeat();
    }

    stopMusic() {
      this.musicActive = false;
      if (this.musicTimer) {
        global.clearTimeout(this.musicTimer);
        this.musicTimer = null;
      }
    }

    scheduleNextBeat() {
      if (!this.musicActive) return;
      const melody = [
        523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33,
        523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 0,
        587.33, 698.46, 880.0, 698.46, 783.99, 659.25, 587.33, 523.25,
        440.0, 523.25, 587.33, 659.25, 587.33, 523.25, 493.88, 0
      ];
      const bass = [
        130.81, 0, 196.0, 0, 174.61, 0, 196.0, 0,
        130.81, 0, 164.81, 0, 196.0, 0, 130.81, 0,
        146.83, 0, 220.0, 0, 196.0, 0, 164.81, 0,
        110.0, 0, 146.83, 0, 196.0, 0, 130.81, 0
      ];

      if (!this.musicMuted && this.ctx && this.ctx.state === 'running') {
        const idx = this.musicStep % melody.length;
        const mNote = melody[idx];
        const bNote = bass[idx];
        if (mNote > 0) {
          this.playMusicNote(mNote, 'triangle', 0.14, 0.045);
        }
        if (bNote > 0) {
          this.playMusicNote(bNote, 'sine', 0.18, 0.055);
        }
      }
      this.musicStep += 1;
      const intervalMs = Math.round(185 / Math.max(0.8, this.tempoScale));
      this.musicTimer = global.setTimeout(() => this.scheduleNextBeat(), intervalMs);
    }

    playMusicNote(freq, type, duration, gain) {
      const ctx = this.ctx;
      if (!ctx || this.musicMuted) return;
      const start = ctx.currentTime;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(gain, start + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(env);
      env.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    }
  }

  global.DreamRun = global.DreamRun || {};
  global.DreamRun.SoundEngine = SoundEngine;
})(window);
