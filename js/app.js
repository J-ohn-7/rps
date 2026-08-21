/**
 * RPS - Competitive Online Arcade Game Entry Point
 * Bootstraps Supabase Auth lifecycle, persistent session hydration, VFX, and UI Router.
 */

import { vfx } from './vfx.js';
import { ui } from './ui.js';
import { audio } from './audio.js';
import { store } from './state.js';
import * as db from './supabase.js';

document.addEventListener('DOMContentLoaded', async () => {
  // 1. Initialize Visual Effects Engine
  vfx.init();

  // 2. Hydrate session from Supabase Auth
  try {
    await store.init();
  } catch (err) {
    console.error('Initial state hydration failed:', err);
  }

  // 3. Initialize UI & Router
  ui.init();

  // 4. Listen for Supabase Auth Events (Sign in, Sign out, Recovery)
  db.onAuthStateChange(async (event, session) => {
    console.log('Supabase Auth Event:', event);

    if (event === 'SIGNED_IN' && session?.user) {
      await store.init();
      ui.hideAuthModal();
      ui.render(store.getState());
      ui.navigateTo('home');
    } else if (event === 'SIGNED_OUT') {
      ui.hideAuthModal();
      ui.render(store.getState());
      ui.navigateTo('home');
    } else if (event === 'PASSWORD_RECOVERY') {
      const resetModal = document.getElementById('reset-password-modal');
      if (resetModal) resetModal.classList.add('active');
    }
  });

  // 5. Initialize Audio upon first user interaction (browser policy)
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
    '%c RPS %c Authenticated Cyber Arcade Ready %c',
    'background:#00f0ff;color:#000;font-weight:bold;padding:2px 6px;border-radius:3px;',
    'background:#121422;color:#00f0ff;padding:2px 6px;',
    ''
  );
});
