/**
 * RPS - Visual Effects Engine
 * Handles 60fps Canvas particle simulations, screen shake, screen flash, and glitch triggers.
 */

import { store } from './state.js';

class VFXEngine {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
    this.ambientParticles = [];
    this.animFrameId = null;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
  }

  init() {
    this.canvas = document.getElementById('vfx-canvas');
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');
    this.resize();

    window.addEventListener('resize', () => this.resize());
    this.initAmbientParticles();
    this.loop();
  }

  resize() {
    if (!this.canvas) return;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
  }

  isVFXEnabled() {
    return store.getState().settings.vfxEnabled;
  }

<<<<<<< HEAD
=======
  isScreenShakeEnabled() {
    return store.getState().settings.screenShakeEnabled && this.isVFXEnabled();
  }

>>>>>>> be0bdd1fa34c2f9ff8f28d32c4f4dfeaa88fcf2d
  isGlitchEnabled() {
    return store.getState().settings.glitchEffectsEnabled && this.isVFXEnabled();
  }

<<<<<<< HEAD
  // --- SCREEN SHAKE (Removed) ---
  shake() {
    // Screen shake feature removed
=======
  // --- SCREEN SHAKE ---

  shake(type = 'heavy') {
    if (!this.isScreenShakeEnabled()) return;
    const root = document.getElementById('app-root');
    if (!root) return;

    root.classList.remove('shake-light', 'shake-heavy');
    // Force reflow
    void root.offsetWidth;

    if (type === 'light') {
      root.classList.add('shake-light');
      setTimeout(() => root.classList.remove('shake-light'), 350);
    } else {
      root.classList.add('shake-heavy');
      setTimeout(() => root.classList.remove('shake-heavy'), 550);
    }
>>>>>>> be0bdd1fa34c2f9ff8f28d32c4f4dfeaa88fcf2d
  }

  // --- FLASH EFFECT ---

  flash(color = 'rgba(255, 255, 255, 0.4)', durationMs = 120) {
    if (!this.isVFXEnabled()) return;
    const flashEl = document.getElementById('flash-overlay');
    if (!flashEl) return;

    flashEl.style.backgroundColor = color;
    flashEl.style.opacity = '1';

    setTimeout(() => {
      flashEl.style.opacity = '0';
    }, durationMs);
  }

  // --- GLITCH TRIGGER ---

  triggerGlitch(selector = '.glitch-text', durationMs = 600) {
    if (!this.isGlitchEnabled()) return;
    const elements = document.querySelectorAll(selector);
    elements.forEach(el => {
      el.classList.add('glitching');
      setTimeout(() => {
        el.classList.remove('glitching');
      }, durationMs);
    });
  }

  // --- CANVAS PARTICLE SYSTEM ---

  initAmbientParticles() {
    this.ambientParticles = [];
    const count = Math.min(35, Math.floor(window.innerWidth / 35));
    for (let i = 0; i < count; i++) {
      this.ambientParticles.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: -Math.random() * 0.5 - 0.2,
        size: Math.random() * 2 + 1,
        color: Math.random() > 0.5 ? 'rgba(0, 240, 255, ' : 'rgba(157, 0, 255, ',
        alpha: Math.random() * 0.4 + 0.1,
        fading: Math.random() * 0.01 + 0.005
      });
    }
  }

  /**
   * Spawn explosive clash sparks
   */
  spawnClashSparks(x, y) {
    if (!this.isVFXEnabled()) return;
    const originX = x ?? this.width / 2;
    const originY = y ?? this.height / 2;
    const count = 70;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 12 + 3;
      const colors = ['#00f0ff', '#ff0055', '#ffb700', '#ffffff', '#9d00ff'];
      
      this.particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: Math.random() * 4 + 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        decay: Math.random() * 0.025 + 0.015,
        gravity: 0.2,
        shape: 'spark'
      });
    }
  }

  /**
   * Spawn victory celebration confetti / radiant stars
   */
  spawnVictoryConfetti() {
    if (!this.isVFXEnabled()) return;
    const count = 90;
    for (let i = 0; i < count; i++) {
      const x = Math.random() * this.width;
      const y = -10;
      const colors = ['#00ff88', '#00f0ff', '#ffb700', '#ffffff'];

      this.particles.push({
        x: x,
        y: y,
        vx: (Math.random() - 0.5) * 4,
        vy: Math.random() * 5 + 3,
        size: Math.random() * 6 + 3,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        decay: Math.random() * 0.008 + 0.004,
        gravity: 0.1,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.1,
        shape: 'confetti'
      });
    }
  }

  /**
   * Spawn defeat fading embers
   */
  spawnDefeatEmbers() {
    if (!this.isVFXEnabled()) return;
    const count = 45;
    for (let i = 0; i < count; i++) {
      const x = (this.width / 2) + (Math.random() - 0.5) * 300;
      const y = this.height / 2 + 50;

      this.particles.push({
        x: x,
        y: y,
        vx: (Math.random() - 0.5) * 2,
        vy: -Math.random() * 3 - 1,
        size: Math.random() * 3 + 1,
        color: '#ff0055',
        alpha: 0.9,
        decay: Math.random() * 0.015 + 0.01,
        gravity: -0.02,
        shape: 'ember'
      });
    }
  }

  loop() {
    if (this.ctx && this.isVFXEnabled()) {
      this.ctx.clearRect(0, 0, this.width, this.height);

      // Render Ambient cyber motes
      this.ambientParticles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha += p.fading;

        if (p.alpha <= 0.1 || p.alpha >= 0.5) p.fading = -p.fading;
        if (p.y < 0) p.y = this.height;
        if (p.x < 0) p.x = this.width;
        if (p.x > this.width) p.x = 0;

        this.ctx.fillStyle = p.color + p.alpha + ')';
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        this.ctx.fill();
      });

      // Render Dynamic Action Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity || 0;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          this.particles.splice(i, 1);
          continue;
        }

        this.ctx.save();
        this.ctx.globalAlpha = Math.max(0, p.alpha);
        this.ctx.fillStyle = p.color;

        if (p.shape === 'confetti') {
          p.rotation += p.vRot || 0.05;
          this.ctx.translate(p.x, p.y);
          this.ctx.rotate(p.rotation);
          this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 1.5);
        } else if (p.shape === 'spark') {
          this.ctx.beginPath();
          this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          this.ctx.fill();
          // Glow tail
          this.ctx.strokeStyle = p.color;
          this.ctx.lineWidth = 1;
          this.ctx.beginPath();
          this.ctx.moveTo(p.x, p.y);
          this.ctx.lineTo(p.x - p.vx * 2, p.y - p.vy * 2);
          this.ctx.stroke();
        } else {
          this.ctx.beginPath();
          this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          this.ctx.fill();
        }

        this.ctx.restore();
      }
    }

    this.animFrameId = requestAnimationFrame(() => this.loop());
  }
}

export const vfx = new VFXEngine();
