import { GAME_CONFIG } from '../config/gameConfig.js';

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.customBuffers = new Map();
    this.customUrls = new Map();
    this.lastPlayed = new Map();
    this.engineOsc = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.ambGain = null;
    this.ambFilter = null;
    this.bgmTracks = ['/assets/music/song1.mpeg', '/assets/music/song2.mpeg'];
    this.bgmIndex = 0;
    this.bgmAudio = null;
    this.bgmEnabled = true;
    this.bgmPlaying = false;
    this.bgmBaseVolume = 0.2;
    this._duckTimer = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  unlock() {
    this.ensureContext();
    if (this.bgmEnabled && !this.muted) {
      const el = this.ensureBgm();
      el.muted = false;
      el.volume = this.bgmBaseVolume;
      if (el.paused) {
        el.play().catch(() => {});
      }
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.ctx) {
      if (this.engineGain) this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      if (this.ambGain) this.ambGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
    if (this.bgmAudio) {
      this.bgmAudio.muted = this.muted;
      if (!this.muted && this.bgmPlaying && this.bgmEnabled) {
        this.bgmAudio.play().catch(() => {});
      }
    }
    return this.muted;
  }

  ensureBgm() {
    if (this.bgmAudio) return this.bgmAudio;
    const el = new Audio(this.bgmTracks[this.bgmIndex]);
    el.volume = this.bgmBaseVolume;
    el.preload = 'auto';
    el.addEventListener('ended', () => {
      this.bgmIndex = (this.bgmIndex + 1) % this.bgmTracks.length;
      el.src = this.bgmTracks[this.bgmIndex];
      if (this.bgmPlaying && this.bgmEnabled && !this.muted) {
        el.play().catch(() => {});
      }
    });
    this.bgmAudio = el;
    return el;
  }

  startMusic() {
    this.bgmPlaying = true;
    if (!this.bgmEnabled || this.muted) return;
    const el = this.ensureBgm();
    el.muted = false;
    el.volume = this.bgmBaseVolume;
    el.play().catch(() => {});
  }

  pauseMusic() {
    this.bgmPlaying = false;
    if (this.bgmAudio) {
      this.bgmAudio.pause();
    }
  }

  nextTrack() {
    this.bgmIndex = (this.bgmIndex + 1) % this.bgmTracks.length;
    const el = this.ensureBgm();
    el.src = this.bgmTracks[this.bgmIndex];
    if (this.bgmPlaying && this.bgmEnabled && !this.muted) {
      el.play().catch(() => {});
    }
    return this.bgmIndex + 1;
  }

  toggleMusic() {
    this.bgmEnabled = !this.bgmEnabled;
    if (!this.bgmEnabled) {
      if (this.bgmAudio) this.bgmAudio.pause();
    } else if (this.bgmPlaying && !this.muted) {
      this.startMusic();
    }
    return this.bgmEnabled;
  }

  duckMusic() {
    if (!this.bgmAudio || this.muted || !this.bgmEnabled) return;
    this.bgmAudio.volume = 0.09;
    clearTimeout(this._duckTimer);
    this._duckTimer = setTimeout(() => {
      if (this.bgmAudio) this.bgmAudio.volume = this.bgmBaseVolume;
    }, 1200);
  }

  updateAmbience(isRain = false, isPlaying = false) {
    if (!this.ctx || this.muted || !isPlaying) {
      if (this.ambGain && this.ctx) {
        this.ambGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      }
      return;
    }

    if (!this.ambGain) {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.04 * white) / 1.04;
        data[i] = last * 1.8;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      this.ambFilter = this.ctx.createBiquadFilter();
      this.ambFilter.type = 'bandpass';
      this.ambFilter.frequency.value = 420;
      this.ambFilter.Q.value = 0.7;

      this.ambGain = this.ctx.createGain();
      this.ambGain.gain.value = 0;
      src.connect(this.ambFilter);
      this.ambFilter.connect(this.ambGain);
      this.ambGain.connect(this.ctx.destination);
      src.start();
    }

    const t = this.ctx.currentTime;
    this.ambFilter.frequency.setTargetAtTime(isRain ? 950 : 380, t, 0.25);
    this.ambGain.gain.setTargetAtTime(isRain ? 0.085 : 0.038, t, 0.25);
  }

  updateEngine(speedRatio = 0, isPlaying = false) {
    if (!this.ctx || this.muted || !isPlaying) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }

    if (!this.engineOsc) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineGain = this.ctx.createGain();
      this.engineOsc.type = 'sawtooth';
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 260;
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
    }

    const r = Math.max(0, Math.min(1.5, speedRatio));
    const t = this.ctx.currentTime;
    const freq = 48 + r * 118;
    const cutoff = 180 + r * 520;
    const vol = 0.065 + Math.min(1, r) * 0.11;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(cutoff, t, 0.06);
    this.engineGain.gain.setTargetAtTime(vol, t, 0.08);
  }

  playHorn() {
    if (this.muted) return;
    const now = performance.now();
    if (now - (this.lastPlayed.get('horn') || 0) < 350) return;
    this.lastPlayed.set('horn', now);
    this.ensureContext();
    this.duckMusic();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    for (const freq of [392, 493.88]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.29);
    }
  }

  async setCustomClip(eventId, file) {
    this.ensureContext();
    const url = URL.createObjectURL(file);
    this.customUrls.set(eventId, { url, name: file.name });
    try {
      const arr = await file.arrayBuffer();
      if (this.ctx) {
        const buf = await this.ctx.decodeAudioData(arr);
        this.customBuffers.set(eventId, buf);
      }
    } catch {
      // Fallback to HTMLAudioElement playback via URL if decode fails
    }
  }

  getClipName(eventId) {
    return this.customUrls.get(eventId)?.name || 'Built-in SFX';
  }

  playEvent(eventId) {
    if (this.muted) return;
    const now = performance.now();
    if (now - (this.lastPlayed.get(eventId) || 0) < 450) return;
    this.lastPlayed.set(eventId, now);

    this.ensureContext();
    this.duckMusic();

    // 1. Custom uploaded buffer
    const buf = this.customBuffers.get(eventId);
    if (buf && this.ctx) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.ctx.destination);
      src.start(0);
      return;
    }

    // 2. Custom uploaded URL or default file if present
    const custom = this.customUrls.get(eventId);
    if (custom) {
      const audio = new Audio(custom.url);
      audio.volume = 1.0;
      audio.play().catch(() => {});
      return;
    }

    const def = GAME_CONFIG.audioEvents.find((e) => e.id === eventId);
    if (def?.defaultFile) {
      // Try default file silently; if missing, play synthesized SFX
      const audio = new Audio(def.defaultFile);
      audio.volume = 1.0;
      audio.play().catch(() => this.playSynth(eventId));
      return;
    }

    this.playSynth(eventId);
  }

  playSynth(eventId) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);

    if (eventId === 'intro' || eventId === 'won') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, t);
      osc.frequency.exponentialRampToValueAtTime(880, t + 0.25);
      gain.gain.setValueAtTime(0.34, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.start(t);
      osc.stop(t + 0.35);
    } else if (eventId === 'boost') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, t);
      osc.frequency.exponentialRampToValueAtTime(720, t + 0.28);
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.start(t);
      osc.stop(t + 0.3);
    } else if (eventId === 'hit' || eventId === 'fallen') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.22);
      gain.gain.setValueAtTime(0.36, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.start(t);
      osc.stop(t + 0.24);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(660, t + 0.14);
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.start(t);
      osc.stop(t + 0.16);
    }
  }
}
