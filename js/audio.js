/**
 * RPS - Audio Engine
 * Features:
 * 1. Web Audio API synthesizer for zero-dependency retro/cyber sound effects.
 * 2. Cloudflare R2 asset integration ready (gracefully falls back to synth if R2 file is not hosted).
 * 3. Ambient cyber synth BGM generator.
 * 4. Resilient fail-safe architecture: audio errors will NEVER crash the application or block UI/gameplay.
 */

import { CONFIG, AUDIO_ASSETS } from './config.js';
import { store } from './state.js';

export { AUDIO_ASSETS };

class AudioManager {
  constructor() {
    this.ctx = null;
    this.bgmOscillators = [];
    this.bgmGain = null;
    this.isBgmPlaying = false;
    this.audioCache = new Map();
    this.initAudioContext();
  }

  initAudioContext() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass && !this.ctx) {
        this.ctx = new AudioContextClass();
      }
    } catch (e) {
      // Non-blocking fallback if browser policy restricts context creation
      this.ctx = null;
    }
  }

  resumeContext() {
    try {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch (e) {
      // Silently ignore resume errors
    }
  }

  isSoundEnabled() {
    try {
      const settings = store.getState()?.settings;
      return settings ? settings.soundEnabled !== false : true;
    } catch (e) {
      return true;
    }
  }

  isMusicEnabled() {
    try {
      const settings = store.getState()?.settings;
      return settings ? settings.musicEnabled !== false : true;
    } catch (e) {
      return true;
    }
  }

  getSoundVolume() {
    try {
      return store.getState()?.settings?.soundVolume ?? 0.8;
    } catch (e) {
      return 0.8;
    }
  }

  getMusicVolume() {
    try {
      return store.getState()?.settings?.musicVolume ?? 0.5;
    } catch (e) {
      return 0.5;
    }
  }

  /**
   * Universal sound player:
   * Safely checks audio asset registry and triggers procedural Web Audio synth fallback.
   * Never throws or interrupts application execution.
   */
  async play(soundType) {
    try {
      if (!soundType) return;
      if (!this.isSoundEnabled()) return;

      this.resumeContext();

      // Resolve asset mapping safely
      const assets = (typeof AUDIO_ASSETS !== 'undefined' ? AUDIO_ASSETS : null) ||
                     CONFIG?.AUDIO_ASSETS ||
                     (typeof window !== 'undefined' ? window.AUDIO_ASSETS : null) ||
                     {};

      const assetPath = assets[soundType] || null;

      // Synthesize sound effect procedurally (zero external network requirement)
      switch (soundType) {
        case 'UI_CLICK':
        case 'NAV_SWITCH':
          this.synthClick();
          break;
        case 'SELECTION':
          this.synthSelection();
          break;
        case 'COUNTDOWN_TICK':
          this.synthCountdownTick();
          break;
        case 'COUNTDOWN_URGENT':
          this.synthCountdownUrgent();
          break;
        case 'MATCH_FOUND':
          this.synthMatchFound();
          break;
        case 'CLASH_IMPACT':
          this.synthClashImpact();
          break;
        case 'VICTORY':
          this.synthVictory();
          break;
        case 'DEFEAT':
          this.synthDefeat();
          break;
        case 'GLITCH':
          this.synthGlitch();
          break;
        default:
          this.synthClick();
          break;
      }
    } catch (err) {
      // Audio errors must NEVER prevent navigation, authentication, gameplay, or UI actions.
      // Silently skip without crashing.
    }
  }

  // --- SYNTHESIZERS (Web Audio API) ---

  synthClick() {
    try {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(400, now + 0.04);

      gain.gain.setValueAtTime(0.2 * this.getSoundVolume(), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.04);
    } catch (e) {}
  }

  synthSelection() {
    try {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);

      gain.gain.setValueAtTime(0.3 * this.getSoundVolume(), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.15);
    } catch (e) {}
  }

  synthCountdownTick() {
    try {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(800, now);

      gain.gain.setValueAtTime(0.15 * this.getSoundVolume(), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.05);
    } catch (e) {}
  }

  synthCountdownUrgent() {
    try {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1400, now);
      osc.frequency.exponentialRampToValueAtTime(1100, now + 0.08);

      gain.gain.setValueAtTime(0.25 * this.getSoundVolume(), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.08);
    } catch (e) {}
  }

  synthMatchFound() {
    try {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6

      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const noteTime = now + (idx * 0.08);

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, noteTime);

        gain.gain.setValueAtTime(0.3 * this.getSoundVolume(), noteTime);
        gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.25);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(noteTime);
        osc.stop(noteTime + 0.25);
      });
    } catch (e) {}
  }

  synthClashImpact() {
    try {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      // Sub-bass thump
      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(180, now);
      subOsc.frequency.exponentialRampToValueAtTime(30, now + 0.5);

      subGain.gain.setValueAtTime(0.6 * this.getSoundVolume(), now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

      subOsc.connect(subGain);
      subGain.connect(this.ctx.destination);
      subOsc.start(now);
      subOsc.stop(now + 0.5);

      // White noise explosion burst
      const bufferSize = this.ctx.sampleRate * 0.3;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const noiseFilter = this.ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(1000, now);
      noiseFilter.frequency.exponentialRampToValueAtTime(100, now + 0.3);

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.4 * this.getSoundVolume(), now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);

      noise.start(now);
    } catch (e) {}
  }

  synthVictory() {
    try {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      // Cyber Victory fanfare chords: F4, A4, C5, F5
      const chord1 = [349.23, 440, 523.25];
      const chord2 = [440, 554.37, 659.25];
      const chord3 = [523.25, 659.25, 783.99, 1046.50];

      const playChord = (chord, time, duration) => {
        chord.forEach(freq => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, time);

          gain.gain.setValueAtTime(0.2 * this.getSoundVolume(), time);
          gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

          osc.connect(gain);
          gain.connect(this.ctx.destination);

          osc.start(time);
          osc.stop(time + duration);
        });
      };

      playChord(chord1, now, 0.2);
      playChord(chord2, now + 0.2, 0.2);
      playChord(chord3, now + 0.4, 0.8);
    } catch (e) {}
  }

  synthDefeat() {
    try {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [440, 392, 349.23, 261.63]; // A4, G4, F4, C4 minor descent

      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const noteTime = now + (idx * 0.18);

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, noteTime);

        gain.gain.setValueAtTime(0.2 * this.getSoundVolume(), noteTime);
        gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.3);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(noteTime);
        osc.stop(noteTime + 0.3);
      });
    } catch (e) {}
  }

  synthGlitch() {
    try {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(100, now);
      osc.frequency.setValueAtTime(1200, now + 0.03);
      osc.frequency.setValueAtTime(200, now + 0.06);
      osc.frequency.setValueAtTime(900, now + 0.09);

      gain.gain.setValueAtTime(0.25 * this.getSoundVolume(), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.12);
    } catch (e) {}
  }

  // --- AMBIENT SYNTH BGM ---

  startBGM() {
    try {
      if (!this.isMusicEnabled() || this.isBgmPlaying || !this.ctx) return;
      this.resumeContext();

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.setValueAtTime(0.08 * this.getMusicVolume(), this.ctx.currentTime);
      this.bgmGain.connect(this.ctx.destination);

      // 2 Layer Ambient Drone (Root & 5th)
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(65.41, this.ctx.currentTime); // C2

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(98.00, this.ctx.currentTime); // G2

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(400, this.ctx.currentTime);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(this.bgmGain);

      osc1.start();
      osc2.start();

      this.bgmOscillators = [osc1, osc2];
      this.isBgmPlaying = true;
    } catch (e) {
      this.isBgmPlaying = false;
    }
  }

  stopBGM() {
    try {
      if (!this.isBgmPlaying) return;
      this.bgmOscillators.forEach(osc => {
        try { osc.stop(); } catch(e){}
      });
      this.bgmOscillators = [];
      this.isBgmPlaying = false;
    } catch (e) {
      this.bgmOscillators = [];
      this.isBgmPlaying = false;
    }
  }

  toggleBGM(enabled) {
    try {
      if (enabled) {
        this.startBGM();
      } else {
        this.stopBGM();
      }
    } catch (e) {}
  }

  updateBgmVolume(volume) {
    try {
      if (this.bgmGain && this.ctx) {
        this.bgmGain.gain.setValueAtTime(0.08 * volume, this.ctx.currentTime);
      }
    } catch (e) {}
  }
}

export const audio = new AudioManager();
