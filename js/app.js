/**
 * RPS - Web3 Arcade Game Entry Point
 */

import { vfx } from './vfx.js';
import { ui } from './ui.js';
import { wallet } from './wallet.js';
import { audio } from './audio.js';

document.addEventListener('DOMContentLoaded', () => {
  // Initialize Visual Effects Engine
  vfx.init();

  // Initialize Wallet Manager
  wallet.init();

  // Initialize UI & Router
  ui.init();

  // Initialize Audio upon first user interaction (browser policy)
  const initAudioOnFirstGesture = () => {
    audio.resumeContext();
    window.removeEventListener('click', initAudioOnFirstGesture);
    window.removeEventListener('keydown', initAudioOnFirstGesture);
    window.removeEventListener('touchstart', initAudioOnFirstGesture);
  };

  window.addEventListener('click', initAudioOnFirstGesture);
  window.addEventListener('keydown', initAudioOnFirstGesture);
  window.addEventListener('touchstart', initAudioOnFirstGesture);

  console.log(
    '%c RPS %c Web3 Arcade Game initialized %c',
    'background:#00f0ff;color:#000;font-weight:bold;padding:2px 6px;border-radius:3px;',
    'background:#121422;color:#00f0ff;padding:2px 6px;',
    ''
  );
});
