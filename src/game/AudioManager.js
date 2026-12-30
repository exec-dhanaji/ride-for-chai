import { GAME_CONFIG } from '../config/gameConfig.js';

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.customBuffers = new Map();
    this.customUrls = new Map();
    this.lastPlayed = new Map();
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

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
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
      audio.volume = 0.85;
      audio.play().catch(() => {});
      return;
    }

    const def = GAME_CONFIG.audioEvents.find((e) => e.id === eventId);
    if (def?.defaultFile) {
      // Try default file silently; if missing, play synthesized SFX
      const audio = new Audio(def.defaultFile);
      audio.volume = 0.85;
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
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.start(t);
      osc.stop(t + 0.35);
    } else if (eventId === 'boost') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, t);
      osc.frequency.exponentialRampToValueAtTime(720, t + 0.28);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.start(t);
      osc.stop(t + 0.3);
    } else if (eventId === 'hit' || eventId === 'fallen') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.22);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.start(t);
      osc.stop(t + 0.24);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(660, t + 0.14);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.start(t);
      osc.stop(t + 0.16);
    }
  }
}
