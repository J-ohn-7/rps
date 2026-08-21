/**
 * RPS - UI Controller, Router, Auth View Manager & Event Orchestrator
 * Connects DOM elements to Supabase Auth, StateStore, BattleEngine, Audio, and VFX engines.
 * Supports public viewing of Home and Tournaments, prompting authentication on protected actions.
 */

import { CONFIG } from './config.js';
import { store } from './state.js';
import { audio } from './audio.js';
import { vfx } from './vfx.js';
import { game } from './game.js';
import * as db from './supabase.js';

class UIController {
  constructor() {
    this.currentPage = 'home';
    this.currentTournamentFilter = 'ALL';
    this.activeDrawer = null;
    this.activeBracketTournId = null;
    this.selectedSignupAvatar = '⚡';
    this.dailyBonusTimerInterval = null;
  }

  init() {
    this.bindNavigation();
    this.bindAuthEvents();
    this.bindHomeEvents();
    this.bindPlayModeEvents();
    this.bindGameEvents();
    this.bindTournamentsEvents();
    this.bindAccountEvents();
    this.bindKeyboardShortcuts();
    this.startDailyBonusTimer();

    // Subscribe to store state changes
    store.subscribe((state) => {
      this.render(state);
    });

    // Always ensure app is visible and start on Home page
    this.hideAuthModal();
    this.render(store.getState());
    this.navigateTo('home');
  }

  // ==========================================================================
  // AUTHENTICATION MODAL CONTROLLER
  // ==========================================================================

  showAuthModal(reason = null) {
    const authContainer = document.getElementById('auth-container');
    if (authContainer) {
      authContainer.style.display = 'flex';
      audio.play('UI_CLICK');
    }
    this.clearAuthAlert();
    if (reason) {
      this.showAuthAlert(reason, 'success');
    }
  }

  hideAuthModal() {
    const authContainer = document.getElementById('auth-container');
    if (authContainer) {
      authContainer.style.display = 'none';
    }
    this.clearAuthAlert();
  }

  showAuthAlert(message, type = 'error', targetBoxId = 'auth-alert-box') {
    const alertBox = document.getElementById(targetBoxId);
    if (!alertBox) return;
    alertBox.textContent = message;
    alertBox.className = `auth-alert-box ${type}`;
  }

  clearAuthAlert(targetBoxId = 'auth-alert-box') {
    const alertBox = document.getElementById(targetBoxId);
    if (alertBox) {
      alertBox.textContent = '';
      alertBox.className = 'auth-alert-box';
    }
  }

  bindAuthEvents() {
    // Close modal button (✕)
    const closeAuthBtn = document.getElementById('close-auth-modal-btn');
    closeAuthBtn?.addEventListener('click', () => {
      audio.play('UI_CLICK');
      this.hideAuthModal();
    });

    // Tab switching (Sign In vs Sign Up)
    const tabSignIn = document.getElementById('tab-auth-signin');
    const tabSignUp = document.getElementById('tab-auth-signup');
    const formSignIn = document.getElementById('auth-signin-form');
    const formSignUp = document.getElementById('auth-signup-form');
    const switchToSignUp = document.getElementById('auth-switch-to-signup');
    const switchToSignIn = document.getElementById('auth-switch-to-signin');

    const selectTab = (tab) => {
      audio.play('UI_CLICK');
      this.clearAuthAlert();
      if (tab === 'signin') {
        tabSignIn?.classList.add('active');
        tabSignUp?.classList.remove('active');
        if (formSignIn) formSignIn.style.display = 'flex';
        if (formSignUp) formSignUp.style.display = 'none';
      } else {
        tabSignUp?.classList.add('active');
        tabSignIn?.classList.remove('active');
        if (formSignUp) formSignUp.style.display = 'flex';
        if (formSignIn) formSignIn.style.display = 'none';
      }
    };

    tabSignIn?.addEventListener('click', () => selectTab('signin'));
    tabSignUp?.addEventListener('click', () => selectTab('signup'));
    switchToSignUp?.addEventListener('click', () => selectTab('signup'));
    switchToSignIn?.addEventListener('click', () => selectTab('signin'));

    // Avatar selector for Sign Up (5 Choices)
    const avatarItems = document.querySelectorAll('.auth-avatar-item');
    avatarItems.forEach(item => {
      item.addEventListener('click', () => {
        avatarItems.forEach(i => i.classList.remove('selected'));
        item.classList.add('selected');
        this.selectedSignupAvatar = item.getAttribute('data-avatar') || '⚡';
        audio.play('SELECTION');
      });
    });

    // 1. Sign In Form Submission
    formSignIn?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('signin-email')?.value.trim();
      const password = document.getElementById('signin-password')?.value;
      const submitBtn = document.getElementById('signin-submit-btn');

      if (!email || !password) return;

      try {
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'AUTHENTICATING...';
        }
        this.clearAuthAlert();

        await db.signIn({ email, password });
        audio.play('VICTORY');
        vfx.spawnVictoryConfetti();

        await store.init();
        this.hideAuthModal();
        this.render(store.getState());
        this.navigateTo('home');

      } catch (err) {
        audio.play('DEFEAT');
        const msg = err.message || 'Invalid email or password. Please try again.';
        this.showAuthAlert(msg, 'error');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = '⚔️ ENTER CYBER ARENA';
        }
      }
    });

    // 2. Sign Up Form Submission
    formSignUp?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('signup-username')?.value.trim();
      const email = document.getElementById('signup-email')?.value.trim();
      const password = document.getElementById('signup-password')?.value;
      const submitBtn = document.getElementById('signup-submit-btn');

      if (!email || !password || !username) return;

      try {
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'CREATING DUELIST PROFILE...';
        }
        this.clearAuthAlert();

        const data = await db.signUp({
          email,
          password,
          username,
          avatar: this.selectedSignupAvatar
        });

        audio.play('VICTORY');

        vfx.spawnVictoryConfetti();
        await store.init();
        this.hideAuthModal();
        this.render(store.getState());
        this.navigateTo('home');

      } catch (err) {
        audio.play('DEFEAT');
        const msg = err.message || 'Failed to create profile. Please check your details.';
        this.showAuthAlert(msg, 'error');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = '🚀 INITIALIZE DUELIST PROFILE';
        }
      }
    });

    // 3. Forgot Password Modal
    const forgotLink = document.getElementById('auth-forgot-password-link');
    const forgotModal = document.getElementById('forgot-password-modal');
    const closeForgotBtn = document.getElementById('close-forgot-modal-btn');
    const forgotForm = document.getElementById('forgot-password-form');

    forgotLink?.addEventListener('click', () => {
      audio.play('UI_CLICK');
      if (forgotModal) forgotModal.classList.add('active');
      this.clearAuthAlert('forgot-alert-box');
    });

    closeForgotBtn?.addEventListener('click', () => {
      if (forgotModal) forgotModal.classList.remove('active');
    });

    forgotForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('forgot-email')?.value.trim();
      const submitBtn = document.getElementById('forgot-submit-btn');
      if (!email) return;

      try {
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'SENDING...';
        }
        await db.sendPasswordResetEmail(email);
        this.showAuthAlert(`Password recovery email sent to ${email}. Check your inbox.`, 'success', 'forgot-alert-box');
      } catch (err) {
        this.showAuthAlert(err.message || 'Could not send recovery email.', 'error', 'forgot-alert-box');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'SEND RECOVERY LINK';
        }
      }
    });

    // 4. Reset Password Modal (Recovery Link)
    const resetForm = document.getElementById('reset-password-form');
    resetForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const newPassword = document.getElementById('reset-new-password')?.value;
      const submitBtn = document.getElementById('reset-submit-btn');
      if (!newPassword) return;

      try {
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'UPDATING...';
        }
        await db.updatePassword(newPassword);
        audio.play('VICTORY');
        const resetModal = document.getElementById('reset-password-modal');
        if (resetModal) resetModal.classList.remove('active');
        await store.init();
        this.hideAuthModal();
        this.render(store.getState());
        this.navigateTo('home');
      } catch (err) {
        this.showAuthAlert(err.message || 'Failed to update password.', 'error', 'reset-alert-box');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'UPDATE PASSWORD & ENTER ARENA';
        }
      }
    });

    // 5. Logout Actions
    const hudLogoutBtn = document.getElementById('hud-logout-btn');
    const accLogoutBtn = document.getElementById('acc-logout-btn');

    const handleLogout = async () => {
      if (confirm('Sign out of your RPS competitive session?')) {
        audio.play('DEFEAT');
        await store.logout();
        this.closeAccountDrawer();
        this.render(store.getState());
        this.navigateTo('home');
      }
    };

    hudLogoutBtn?.addEventListener('click', handleLogout);
    accLogoutBtn?.addEventListener('click', handleLogout);
  }

  // ==========================================================================
  // NAVIGATION & ROUTING
  // ==========================================================================

  bindNavigation() {
    document.querySelectorAll('[data-navigate]').forEach(elem => {
      elem.addEventListener('click', (e) => {
        e.preventDefault();
        const page = elem.getAttribute('data-navigate');
        this.navigateTo(page);
      });
    });

    window.addEventListener('rps:navigate', (e) => {
      if (e.detail?.page) {
        this.navigateTo(e.detail.page);
      }
    });
  }

  navigateTo(pageName) {
    // Protected pages: Play & Account require login
    if ((pageName === 'play' || pageName === 'account') && !store.getState().isAuthenticated) {
      audio.play('UI_CLICK');
      this.showAuthModal('Sign in or create a call-sign to duel in the arena and access account features!');
      return;
    }

    if (this.currentPage === pageName && pageName !== 'play') return;

    audio.play('NAV_SWITCH');
    this.currentPage = pageName;

    // Update Desktop Nav
    document.querySelectorAll('.hud-nav .nav-link').forEach(link => {
      const target = link.getAttribute('data-navigate');
      link.classList.toggle('active', target === pageName);
    });

    // Update Mobile Nav
    document.querySelectorAll('.mobile-nav .mobile-nav-item').forEach(item => {
      const target = item.getAttribute('data-navigate');
      item.classList.toggle('active', target === pageName);
    });

    // Toggle Views
    document.querySelectorAll('.page-view').forEach(view => {
      view.classList.remove('active');
    });

    const activeView = document.getElementById(`page-${pageName}`);
    if (activeView) {
      activeView.classList.add('active');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    if (pageName === 'play') {
      game.showModeSelect();
    } else if (pageName === 'tournaments') {
      this.renderTournamentsPage();
    } else if (pageName === 'account') {
      this.renderAccountPage();
    }
  }

  // ==========================================================================
  // STATE RENDERING ENGINE (AUTHORITATIVE)
  // ==========================================================================

  render(state) {
    const isAuth = state.isAuthenticated;
    const p = state.player;

    // 1. Header Elements & Auth Buttons
    const hudCoin = document.getElementById('hud-coin-amount');
    const hudAvatar = document.getElementById('hud-account-avatar-char');
    const hudRank = document.getElementById('hud-rank-badge');
    const hudLoginBtn = document.getElementById('hud-login-btn');
    const hudLogoutBtn = document.getElementById('hud-logout-btn');

    if (hudLoginBtn && hudLogoutBtn) {
      if (isAuth) {
        hudLoginBtn.style.display = 'none';
        hudLogoutBtn.style.display = 'inline-flex';
      } else {
        hudLoginBtn.style.display = 'inline-flex';
        hudLogoutBtn.style.display = 'none';
      }
    }

    if (hudCoin) hudCoin.textContent = isAuth && p ? p.rpsCoins.toLocaleString() : '0';
    if (hudAvatar) hudAvatar.textContent = isAuth && p ? p.avatar : '⚡';
    if (hudRank) hudRank.textContent = isAuth && p ? p.rankTier : 'Guest';

    // 2. Home Page Hero Elements
    const homeAvatar = document.getElementById('home-status-avatar');
    const homeName = document.getElementById('home-status-name');
    const homeRank = document.getElementById('home-status-rank');
    const homeStreak = document.getElementById('home-status-streak');
    const homeElo = document.getElementById('home-status-elo');
    const homeEloNext = document.getElementById('home-elo-next-text');
    const homeEloBar = document.getElementById('home-elo-progress-bar');
    const homeStatWR = document.getElementById('home-stat-winrate');
    const homeStatWins = document.getElementById('home-stat-wins');
    const homeStatCoins = document.getElementById('home-stat-coins');

    if (homeAvatar) homeAvatar.textContent = isAuth && p ? p.avatar : '⚡';
    if (homeName) homeName.textContent = isAuth && p ? p.username : 'Guest Duelist';
    if (homeRank) homeRank.textContent = isAuth && p ? p.rankTier : 'Unranked';
    if (homeStreak) homeStreak.textContent = isAuth && p ? `🔥 ${p.currentStreak} WIN STREAK` : '🔥 PUBLIC ARENA';
    if (homeElo) homeElo.textContent = isAuth && p ? `${p.eloRating} ELO` : '-- ELO';
    if (homeStatCoins) homeStatCoins.textContent = isAuth && p ? p.rpsCoins.toLocaleString() : '0';

    const totalMatches = isAuth && p ? (p.wins + p.losses + p.draws) : 0;
    const wr = totalMatches > 0 && p ? Math.round((p.wins / totalMatches) * 100) : 0;
    if (homeStatWR) homeStatWR.textContent = isAuth && p ? `${wr}%` : '--';
    if (homeStatWins) homeStatWins.textContent = isAuth && p ? `${p.wins}W / ${p.losses}L` : '0W / 0L';

    // ELO Tier Progression Calculation
    if (isAuth && p) {
      const currentElo = p.eloRating;
      const currentRank = CONFIG.RANKS.slice().reverse().find(r => currentElo >= r.minElo) || CONFIG.RANKS[0];
      const nextRankIdx = CONFIG.RANKS.findIndex(r => r.name === currentRank.name) + 1;
      const nextRank = CONFIG.RANKS[nextRankIdx];

      if (nextRank && homeEloNext && homeEloBar) {
        const range = nextRank.minElo - currentRank.minElo;
        const progress = currentElo - currentRank.minElo;
        const pct = Math.min(100, Math.max(5, Math.round((progress / range) * 100)));
        homeEloNext.textContent = `${nextRank.minElo - currentElo} ELO to ${nextRank.name}`;
        homeEloBar.style.width = `${pct}%`;
      } else if (homeEloNext && homeEloBar) {
        homeEloNext.textContent = 'MAX TIER REACHED';
        homeEloBar.style.width = '100%';
      }
    } else {
      if (homeEloNext) homeEloNext.textContent = 'Sign in to track ELO progression';
      if (homeEloBar) homeEloBar.style.width = '0%';
    }

    // 3. Render Sub-components
    this.renderFeaturedTournament();
    this.renderRecentBattlesFeed('home-recent-battles-list');

    if (this.currentPage === 'tournaments') {
      this.renderTournamentsPage();
    } else if (this.currentPage === 'account' && isAuth) {
      this.renderAccountPage();
    }

    if (this.activeDrawer && isAuth) {
      this.renderDrawerContent(this.activeDrawer, state);
    }
  }

  // ==========================================================================
  // HOME PAGE COMPONENTS
  // ==========================================================================

  renderFeaturedTournament() {
    const container = document.getElementById('home-featured-tourn');
    if (!container) return;

    const state = store.getState();
    const featured = state.tournaments.find(t => t.isFeatured) || state.tournaments[0];
    if (!featured) {
      container.innerHTML = `
        <div class="featured-tournament-card" style="text-align:center;padding:2rem;">
          <div style="color:var(--text-muted);font-family:var(--font-mono);font-size:0.9rem;">
            No active tournaments scheduled. Check back soon for upcoming events.
          </div>
        </div>
      `;
      return;
    }

    const isAuth = state.isAuthenticated;
    let btnText = `REGISTER (${featured.entryFee} RPS)`;
    if (isAuth && featured.registered) {
      btnText = '⚔️ VIEW EVENT';
    }

    container.innerHTML = `
      <div class="featured-tournament-card">
        <div class="featured-tourn-header">
          <div>
            <span class="tourn-badge live" style="margin-bottom:0.4rem;display:inline-block;">FEATURED EVENT</span>
            <h3 class="featured-tourn-title">${featured.name}</h3>
            <div style="font-size:0.8rem;color:var(--text-muted);font-family:var(--font-mono);margin-top:0.2rem;">
              Format: ${featured.format} • ${featured.maxPlayers} Duelists
            </div>
          </div>
          <div class="featured-prize-box">
            <span style="font-size:0.65rem;color:var(--text-muted);font-family:var(--font-display);font-weight:700;">PRIZE POOL</span>
            <div style="font-size:1.4rem;color:var(--neon-amber);font-family:var(--font-mono);font-weight:900;">
              ${featured.prizePool.toLocaleString()} RPS
            </div>
          </div>
        </div>

        <div class="featured-tourn-footer">
          <div class="featured-meta-row">
            <span class="meta-pill">Entry: <strong>${featured.entryFee} RPS</strong></span>
            <span class="meta-pill">Starts: <strong>${featured.startTimeText}</strong></span>
          </div>
          <button class="btn btn-amber btn-sm" id="featured-tourn-action-btn">
            ${btnText}
          </button>
        </div>
      </div>
    `;

    const btn = document.getElementById('featured-tourn-action-btn');
    if (btn) {
      btn.addEventListener('click', async () => {
        if (!store.getState().isAuthenticated) {
          this.showAuthModal('Sign in or register your call-sign to join tournament events!');
          return;
        }

        if (featured.registered) {
          this.openTournamentBracketModal(featured.id);
        } else {
          const res = await store.registerForTournament(featured.id);
          if (res.success) {
            audio.play('VICTORY');
            vfx.spawnVictoryConfetti();
            this.openTournamentBracketModal(featured.id);
          } else {
            alert(res.error);
          }
        }
      });
    }
  }

  renderRecentBattlesFeed(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const isHome = containerId === 'home-recent-battles-list';
    const state = store.getState();
    const battles = isHome ? state.gameHistory.slice(0, 5) : state.gameHistory;

    if (battles.length === 0) {
      container.innerHTML = `
        <div style="text-align:center;color:var(--text-muted);padding:2rem 1rem;font-family:var(--font-display);">
          <div style="font-size:1.1rem;font-weight:900;color:#fff;letter-spacing:0.08em;margin-bottom:0.35rem;">NO MATCHES YET</div>
          <div style="font-size:0.85rem;color:var(--text-muted);font-family:var(--font-mono);">Play your first RPS practice duel or enter the arena.</div>
        </div>
      `;
      return;
    }

    const currentUsername = state.player?.username;

    container.innerHTML = battles.map(b => {
      const isWinner = currentUsername ? b.winner === currentUsername : false;
      const isDraw = b.winner === 'DRAW';
      const badgeClass = isDraw ? 'draw' : (isWinner ? 'win' : 'loss');
      const badgeText = isDraw ? 'DRAW' : (isWinner ? 'VICTORY' : 'DEFEAT');

      const icons = { rock: '🪨', paper: '📄', scissors: '✂️' };
      const p1ChoiceIcon = icons[b.choice1] || '';
      const p2ChoiceIcon = icons[b.choice2] || '';

      const modeTag = b.isPractice
        ? '<span class="meta-pill" style="color:var(--neon-cyan);">PRACTICE</span>'
        : (b.mode === 'coins'
          ? '<span class="meta-pill" style="color:var(--neon-amber);">🪙 COINS</span>'
          : (b.mode === 'tournament' ? '<span class="meta-pill" style="color:var(--neon-purple);">🏆 TOURNAMENT</span>' : '<span class="meta-pill">FREE</span>'));

      return `
        <div class="battle-row">
          <div class="battle-players">
            <span class="player-tag">${b.player1} <small style="opacity:0.7;">${p1ChoiceIcon}</small></span>
            <span class="vs-badge">VS</span>
            <span class="player-tag">${b.player2} <small style="opacity:0.7;">${p2ChoiceIcon}</small></span>
          </div>
          <div class="battle-outcome">
            ${modeTag}
            <span class="outcome-badge ${badgeClass}">${badgeText}</span>
            <span class="coin-amount" style="color:${b.rpsCoinsDelta > 0 ? 'var(--neon-green)' : (b.rpsCoinsDelta < 0 ? 'var(--neon-crimson)' : 'var(--text-muted)')};font-size:0.85rem;">
              ${b.isPractice ? '0 RPS' : `${b.rpsCoinsDelta > 0 ? '+' : ''}${b.rpsCoinsDelta} RPS`}
            </span>
            <span class="battle-time">${b.time}</span>
        </div>
      `;
    }).join('');
  }

  bindHomeEvents() {
    const playBtn = document.getElementById('home-play-btn');
    if (playBtn) {
      playBtn.addEventListener('click', () => {
        if (!store.getState().isAuthenticated) {
          this.showAuthModal('Sign in or register your call-sign to enter the RPS arena!');
        } else {
          this.navigateTo('play');
        }
      });
    }

    const allHistoryBtn = document.getElementById('home-all-history-btn');
    if (allHistoryBtn) {
      allHistoryBtn.addEventListener('click', () => {
        if (!store.getState().isAuthenticated) {
          this.showAuthModal('Sign in to view your complete combat history.');
        } else {
          this.navigateTo('account');
          setTimeout(() => this.openAccountDrawer('history'), 100);
        }
      });
    }

    const hudLoginBtn = document.getElementById('hud-login-btn');
    hudLoginBtn?.addEventListener('click', () => {
      this.showAuthModal();
    });

    const hudAccountBtn = document.getElementById('hud-account-btn');
    hudAccountBtn?.addEventListener('click', () => {
      if (!store.getState().isAuthenticated) {
        this.showAuthModal('Sign in to view your account profile and stats.');
      } else {
        this.navigateTo('account');
      }
    });

    const hudCoinChip = document.getElementById('hud-coin-chip');
    hudCoinChip?.addEventListener('click', () => {
      if (!store.getState().isAuthenticated) {
        this.showAuthModal('Sign in to view your coin balance and claim daily rewards.');
      } else {
        this.navigateTo('account');
        setTimeout(() => this.openAccountDrawer('coins'), 100);
      }
    });
  }

  // ==========================================================================
  // PLAY PAGE & GAME MODE SELECTION
  // ==========================================================================

  bindPlayModeEvents() {
    const freePlayBtn = document.getElementById('mode-card-free');
    if (freePlayBtn) {
      freePlayBtn.addEventListener('click', () => {
        if (!store.getState().isAuthenticated) {
          this.showAuthModal('Sign in to play Free Play.');
        } else {
          game.startFreePlay();
        }
      });
    }

    const coinMatchBtn = document.getElementById('mode-card-coins');
    if (coinMatchBtn) {
      coinMatchBtn.addEventListener('click', () => {
        if (!store.getState().isAuthenticated) {
          this.showAuthModal('Sign in to play Coin Duels.');
        } else {
          game.startCoinMatch();
        }
      });
    }

    const tournModeBtn = document.getElementById('mode-card-tournament');
    if (tournModeBtn) {
      tournModeBtn.addEventListener('click', () => this.navigateTo('tournaments'));
    }

    const returnModeSelectBtn = document.getElementById('return-mode-select-btn');
    if (returnModeSelectBtn) {
      returnModeSelectBtn.addEventListener('click', () => game.showModeSelect());
    }

    const cancelMatchmakingBtn = document.getElementById('cancel-matchmaking-btn');
    if (cancelMatchmakingBtn) {
      cancelMatchmakingBtn.addEventListener('click', () => game.showModeSelect());
    }
  }

  bindGameEvents() {
    document.querySelectorAll('.choice-card').forEach(card => {
      card.addEventListener('click', () => {
        const choice = card.getAttribute('data-choice');
        game.selectChoice(choice);
      });
    });

    const rematchBtn = document.getElementById('rematch-btn');
    if (rematchBtn) {
      rematchBtn.addEventListener('click', () => game.rematch());
    }

    const backHomeBtn = document.getElementById('back-home-btn');
    if (backHomeBtn) {
      backHomeBtn.addEventListener('click', () => this.navigateTo('home'));
    }
  }

  // ==========================================================================
  // TOURNAMENTS HUB & BRACKET VIEWER
  // ==========================================================================

  renderTournamentsPage() {
    const state = store.getState();
    const container = document.getElementById('tournaments-list-grid');
    if (!container) return;

    let list = state.tournaments;
    if (this.currentTournamentFilter === 'LIVE') {
      list = list.filter(t => t.status === 'IN_PROGRESS');
    } else if (this.currentTournamentFilter === 'COMPLETED') {
      list = list.filter(t => t.status === 'COMPLETED');
    }

    if (list.length === 0) {
      container.innerHTML = `<div style="grid-column: 1/-1; text-align:center; padding: 2rem; color:var(--text-muted);">No tournaments in this category.</div>`;
      return;
    }

    container.innerHTML = list.map(t => {
      const isCompleted = t.status === 'COMPLETED';
      const isRegistered = t.registered;
      let actionBtn = '';

      if (isCompleted) {
        actionBtn = `<button class="btn btn-ghost btn-sm" style="width:100%;" disabled>CONCLUDED</button>`;
      } else if (isRegistered) {
        actionBtn = `
          <button class="btn btn-primary btn-sm tourn-view-bracket-btn" data-tourn-id="${t.id}" style="width:100%;">
            ⚔️ PLAY / VIEW BRACKET
          </button>
        `;
      } else {
        actionBtn = `
          <button class="btn btn-amber btn-sm tourn-join-btn" data-tourn-id="${t.id}" style="width:100%;">
            REGISTER (${t.entryFee} RPS)
          </button>
        `;
      }

      return `
        <div class="tournament-card ${t.isFeatured ? 'featured-border' : ''}">
          <div>
            <div class="tourn-header">
              <div>
                <div class="tourn-title">${t.name}</div>
                <div class="tourn-format">${t.format}</div>
              </div>
              <span class="tourn-badge ${t.status.toLowerCase()}">${t.status}</span>
            </div>

            <div class="tourn-meta-grid">
              <div class="tourn-meta-item">
                <span class="tourn-meta-label">PRIZE POOL</span>
                <span class="tourn-meta-val prize">${t.prizePool.toLocaleString()} RPS</span>
              </div>
              <div class="tourn-meta-item">
                <span class="tourn-meta-label">ENTRY</span>
                <span class="tourn-meta-val">${t.entryFee} RPS</span>
              </div>
              <div class="tourn-meta-item">
                <span class="tourn-meta-label">PLAYERS</span>
                <span class="tourn-meta-val">${t.maxPlayers}</span>
              </div>
            </div>
            
            <div style="font-size:0.8rem;color:var(--text-muted);font-family:var(--font-mono);margin-top:0.6rem;">
              ⏱ ${t.startTimeText}
            </div>
          </div>

          <div style="margin-top:1rem;">
            ${actionBtn}
          </div>
        </div>
      `;
    }).join('');

    // Bind Join buttons
    container.querySelectorAll('.tourn-join-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!store.getState().isAuthenticated) {
          this.showAuthModal('Sign in or register your call-sign to join tournaments!');
          return;
        }

        const id = btn.getAttribute('data-tourn-id');
        const res = await store.registerForTournament(id);
        if (res.success) {
          audio.play('VICTORY');
          vfx.spawnVictoryConfetti();
          this.renderTournamentsPage();
          this.openTournamentBracketModal(id);
        } else {
          alert(res.error);
        }
      });
    });

    // Bind View Bracket buttons
    container.querySelectorAll('.tourn-view-bracket-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-tourn-id');
        this.openTournamentBracketModal(id);
      });
    });

    // Render tournament leaderboard
    this.renderTournamentLeaderboard();
  }

  async renderTournamentLeaderboard() {
    const tableBody = document.getElementById('tournaments-leaderboard-rows');
    if (!tableBody) return;

    try {
      const list = await db.fetchLeaderboard();
      const p = store.getState().player;

      if (!list || list.length === 0) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="6" style="text-align:center;padding:2.5rem 1rem;color:var(--text-muted);font-family:var(--font-mono);">
              Leaderboard is waiting for competitors.
            </td>
          </tr>
        `;
        return;
      }

      tableBody.innerHTML = list.map((item) => {
        const isTop3 = item.rank <= 3;
        const rankBadges = { 1: '🥇 1ST', 2: '🥈 2ND', 3: '🥉 3RD' };
        const rankDisplay = isTop3 ? `<span class="rank-podium-badge rank-${item.rank}">${rankBadges[item.rank]}</span>` : `#${item.rank}`;
        const isPlayer = store.getState().isAuthenticated && p && (item.id === p._dbId || item.username === p.username);

        return `
          <tr class="${isTop3 ? 'top-tier-row' : ''} ${isPlayer ? 'highlight-player-row' : ''}">
            <td style="font-family:var(--font-mono);font-weight:800;padding:0.75rem 0.6rem;">${rankDisplay}</td>
            <td style="padding:0.75rem 0.6rem;">
              <div style="display:flex;align-items:center;gap:0.6rem;">
                <span style="font-size:1.2rem;">${item.avatar || '⚡'}</span>
                <span style="font-family:var(--font-display);font-weight:800;color:#fff;">
                  ${item.username} ${isPlayer ? '<span class="you-pill">YOU</span>' : ''}
                </span>
              </div>
            </td>
            <td style="font-family:var(--font-mono);font-weight:700;color:var(--neon-cyan);padding:0.75rem 0.6rem;">${item.elo} ELO</td>
            <td style="font-family:var(--font-mono);font-weight:700;color:var(--neon-green);padding:0.75rem 0.6rem;">${item.win_rate || item.winRate || 0}%</td>
            <td style="font-family:var(--font-mono);font-weight:700;color:var(--neon-amber);padding:0.75rem 0.6rem;">🔥 ${item.streak || 0}</td>
            <td style="padding:0.75rem 0.6rem;"><span class="rank-badge-sm">${item.rank_tier || item.rankTier || 'Platinum II'}</span></td>
          </tr>
        `;
      }).join('');
    } catch (err) {
      console.warn('Leaderboard fetch error:', err);
      tableBody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center;padding:2rem;color:var(--text-muted);font-family:var(--font-mono);">
            Leaderboard is waiting for competitors.
          </td>
        </tr>
      `;
    }
  }

  bindTournamentsEvents() {
    document.querySelectorAll('.tourn-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        audio.play('UI_CLICK');
        document.querySelectorAll('.tourn-filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentTournamentFilter = btn.getAttribute('data-filter');
        this.renderTournamentsPage();
      });
    });

    const closeBracketModalBtn = document.getElementById('close-bracket-modal-btn');
    if (closeBracketModalBtn) {
      closeBracketModalBtn.addEventListener('click', () => {
        this.closeTournamentBracketModal();
      });
    }
  }

  // --- TOURNAMENT BRACKET MODAL ---

  openTournamentBracketModal(tournId) {
    this.activeBracketTournId = tournId;
    const modal = document.getElementById('bracket-modal-overlay');
    if (!modal) return;

    modal.classList.add('active');
    this.renderBracketContent(tournId);
  }

  closeTournamentBracketModal() {
    const modal = document.getElementById('bracket-modal-overlay');
    if (modal) modal.classList.remove('active');
    this.activeBracketTournId = null;
  }

  renderBracketContent(tournId) {
    const state = store.getState();
    const tourn = state.tournaments.find(t => t.id === tournId);
    const content = document.getElementById('bracket-modal-content');
    if (!tourn || !content) return;

    if (!tourn.bracket) {
      content.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;text-align:center;padding:3rem 1.5rem;gap:1.2rem;">
          <div style="font-size:3rem;">🏆</div>
          <div>
            <h3 style="font-size:1.4rem;color:#fff;margin-bottom:0.4rem;">${tourn.name}</h3>
            <div style="color:var(--text-muted);font-family:var(--font-mono);font-size:0.85rem;">
              Format: ${tourn.format} • Prize Pool: ${tourn.prizePool.toLocaleString()} RPS
            </div>
          </div>
          <p style="color:var(--text-muted);max-width:440px;line-height:1.6;font-size:0.9rem;">
            ${tourn.registered
              ? '✓ You are officially registered! Live multiplayer bracket execution will start when the tournament matchmaking server opens.'
              : 'Register for this tournament event to secure your slot in the knockout bracket.'}
          </p>
          <div style="display:inline-block;padding:0.4rem 1rem;background:rgba(0,240,255,0.08);border:1px solid rgba(0,240,255,0.25);border-radius:999px;font-family:var(--font-mono);font-size:0.8rem;color:var(--neon-cyan);">
            ⚡ TOURNAMENT SERVER: COMING ONLINE SOON
          </div>
        </div>
      `;
      return;
    }

    const b = tourn.bracket;
    const nextMatch = store.getNextTournamentMatch(tournId);

    const roundTitles = { 1: 'Quarterfinals (Round 1)', 2: 'Semifinals (Round 2)', 3: 'Grand Finals (Round 3)' };
    const currentRoundTitle = roundTitles[tourn.currentRound] || `Round ${tourn.currentRound}`;

    content.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:1.5rem;">
        
        <!-- Header Info -->
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:1rem;border-bottom:1px solid var(--border-subtle);padding-bottom:1rem;">
          <div>
            <h3 style="font-size:1.4rem;color:#fff;margin-bottom:0.2rem;">${tourn.name}</h3>
            <div style="color:var(--text-muted);font-size:0.85rem;font-family:var(--font-mono);">
              ${tourn.status === 'COMPLETED' ? `Winner: 🏆 ${tourn.winner}` : `Current Phase: ${currentRoundTitle}`}
            </div>
          </div>
          <div style="text-align:right;">
            <span style="font-size:0.7rem;color:var(--text-muted);font-family:var(--font-display);font-weight:700;">PRIZE POOL</span>
            <div style="font-size:1.4rem;color:var(--neon-amber);font-family:var(--font-mono);font-weight:900;">${tourn.prizePool.toLocaleString()} RPS</div>
          </div>
        </div>

        <!-- Interactive Next Match Action Banner -->
        ${nextMatch ? `
          <div class="bracket-action-banner">
            <div>
              <div style="font-size:0.8rem;color:var(--neon-cyan);font-weight:800;letter-spacing:0.08em;text-transform:uppercase;">NEXT ROUND OPPONENT READY</div>
              <div style="font-size:1.2rem;font-weight:900;color:#fff;margin-top:0.2rem;">VS ${nextMatch.opponentName}</div>
            </div>
            <button class="btn btn-cinematic-play btn-sm" id="play-bracket-match-btn" style="min-width:200px;">
              ⚔️ ENTER BATTLE ARENA
            </button>
          </div>
        ` : (tourn.status === 'COMPLETED' ? `
          <div class="bracket-action-banner completed">
            <div>
              <div style="font-size:0.8rem;color:var(--neon-green);font-weight:800;letter-spacing:0.08em;">TOURNAMENT CONCLUDED</div>
              <div style="font-size:1.1rem;font-weight:900;color:#fff;">Champion: 🏆 ${tourn.winner}</div>
            </div>
            <button class="btn btn-ghost btn-sm" onclick="ui.closeTournamentBracketModal()">CLOSE BRACKET</button>
          </div>
        ` : '')}

        <!-- Visual 8-Player Bracket Grid -->
        <div class="bracket-grid">
          
          <!-- Round 1: Quarterfinals -->
          <div class="bracket-column">
            <div class="bracket-round-header">QUARTERFINALS</div>
            ${b.round1.map((m) => `
              <div class="bracket-match-box ${m.status === 'COMPLETED' ? 'completed' : ''}">
                <div class="bracket-slot ${m.winner === m.p1 ? 'winner' : ''} ${m.p1 === state.player.username ? 'player-slot' : ''}">
                  <span>${m.p1 || 'TBD'}</span>
                  ${m.winner === m.p1 ? '<span class="check-icon">✓</span>' : ''}
                </div>
                <div class="bracket-slot ${m.winner === m.p2 ? 'winner' : ''} ${m.p2 === state.player.username ? 'player-slot' : ''}">
                  <span>${m.p2 || 'TBD'}</span>
                  ${m.winner === m.p2 ? '<span class="check-icon">✓</span>' : ''}
                </div>
              </div>
            `).join('')}
          </div>

          <!-- Round 2: Semifinals -->
          <div class="bracket-column">
            <div class="bracket-round-header">SEMIFINALS</div>
            ${b.round2.map((m, idx) => `
              <div class="bracket-match-box ${m.status === 'COMPLETED' ? 'completed' : ''}" style="margin-top:${idx === 0 ? '2.5rem' : '4rem'};">
                <div class="bracket-slot ${m.winner === m.p1 ? 'winner' : ''} ${m.p1 === state.player.username ? 'player-slot' : ''}">
                  <span>${m.p1 || 'TBD'}</span>
                  ${m.winner === m.p1 ? '<span class="check-icon">✓</span>' : ''}
                </div>
                <div class="bracket-slot ${m.winner === m.p2 ? 'winner' : ''} ${m.p2 === state.player.username ? 'player-slot' : ''}">
                  <span>${m.p2 || 'TBD'}</span>
                  ${m.winner === m.p2 ? '<span class="check-icon">✓</span>' : ''}
                </div>
              </div>
            `).join('')}
          </div>

          <!-- Round 3: Grand Finals -->
          <div class="bracket-column">
            <div class="bracket-round-header">GRAND FINALS</div>
            ${b.round3.map((m) => `
              <div class="bracket-match-box ${m.status === 'COMPLETED' ? 'completed' : ''}" style="margin-top:6rem;">
                <div class="bracket-slot ${m.winner === m.p1 ? 'winner' : ''} ${m.p1 === state.player.username ? 'player-slot' : ''}">
                  <span>${m.p1 || 'TBD'}</span>
                  ${m.winner === m.p1 ? '<span class="check-icon">🏆</span>' : ''}
                </div>
                <div class="bracket-slot ${m.winner === m.p2 ? 'winner' : ''} ${m.p2 === state.player.username ? 'player-slot' : ''}">
                  <span>${m.p2 || 'TBD'}</span>
                  ${m.winner === m.p2 ? '<span class="check-icon">🏆</span>' : ''}
                </div>
              </div>
            `).join('')}
          </div>

        </div>

      </div>
    `;

    const playBracketMatchBtn = document.getElementById('play-bracket-match-btn');
    if (playBracketMatchBtn && nextMatch) {
      playBracketMatchBtn.addEventListener('click', () => {
        this.closeTournamentBracketModal();
        this.navigateTo('play');
        game.startTournamentMatch(tournId, nextMatch.opponentName, nextMatch.round);
      });
    }
  }

  // ==========================================================================
  // ACCOUNT CONTROL CENTER & CONSOLIDATED DRAWERS
  // ==========================================================================

  renderAccountPage() {
    const state = store.getState();
    const p = state.player;

    const avatarEl = document.getElementById('acc-hero-avatar');
    const nameEl = document.getElementById('acc-hero-name');
    const rankBadgeEl = document.getElementById('acc-hero-rank');
    const eloEl = document.getElementById('acc-hero-elo');
    const coinEl = document.getElementById('acc-hero-coins');
    const idEl = document.getElementById('acc-hero-id');

    if (avatarEl) avatarEl.textContent = p.avatar;
    if (nameEl) nameEl.textContent = p.username;
    if (rankBadgeEl) rankBadgeEl.textContent = p.rankTier;
    if (eloEl) eloEl.textContent = `${p.eloRating} ELO`;
    if (coinEl) coinEl.textContent = `${p.rpsCoins.toLocaleString()} RPS`;
    if (idEl) idEl.textContent = p.playerId;
  }

  bindAccountEvents() {
    document.querySelectorAll('[data-account-drawer]').forEach(card => {
      card.addEventListener('click', () => {
        if (!store.getState().isAuthenticated) {
          this.showAuthModal('Sign in to access your account settings and stats.');
          return;
        }
        const drawerId = card.getAttribute('data-account-drawer');
        this.openAccountDrawer(drawerId);
      });
    });

    document.querySelectorAll('.close-drawer-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.closeAccountDrawer();
      });
    });
  }

  openAccountDrawer(drawerId) {
    if (!store.getState().isAuthenticated) {
      this.showAuthModal();
      return;
    }

    this.activeDrawer = drawerId;
    audio.play('UI_CLICK');

    const overlay = document.getElementById('drawer-overlay');
    if (overlay) overlay.classList.add('active');

    document.querySelectorAll('.account-drawer').forEach(d => d.classList.remove('active'));
    const targetDrawer = document.getElementById(`drawer-${drawerId}`);
    if (targetDrawer) {
      targetDrawer.classList.add('active');
      this.renderDrawerContent(drawerId, store.getState());
    }
  }

  closeAccountDrawer() {
    this.activeDrawer = null;
    const overlay = document.getElementById('drawer-overlay');
    if (overlay) overlay.classList.remove('active');
    document.querySelectorAll('.account-drawer').forEach(d => d.classList.remove('active'));
  }

  renderDrawerContent(drawerId, state) {
    const p = state.player;

    switch (drawerId) {
      case 'profile':
        this._renderProfileDrawer(p);
        break;
      case 'rank-stats':
        this._renderRankStatsDrawer(p);
        break;
      case 'history':
        this.renderRecentBattlesFeed('drawer-full-history-list');
        break;
      case 'coins':
        this._renderCoinsDrawer(p, state);
        break;
      case 'achievements':
        this._renderAchievementsDrawer(state);
        break;
      case 'settings':
        this._renderSettingsDrawer(state.settings);
        break;
      case 'guide':
        break;
    }
  }

  _renderProfileDrawer(p) {
    const nameInput = document.getElementById('profile-name-input');
    if (nameInput) nameInput.value = p.username;

    const avatarGrid = document.getElementById('profile-avatar-grid');
    if (avatarGrid) {
      avatarGrid.innerHTML = CONFIG.AVATARS.map(av => `
        <div class="avatar-option-card ${p.avatar === av.icon ? 'selected' : ''}" data-avatar-icon="${av.icon}">
          <span class="avatar-option-icon">${av.icon}</span>
          <span class="avatar-option-name">${av.name}</span>
        </div>
      `).join('');

      avatarGrid.querySelectorAll('.avatar-option-card').forEach(card => {
        card.addEventListener('click', () => {
          const icon = card.getAttribute('data-avatar-icon');
          store.updatePlayer({ avatar: icon });
          audio.play('SELECTION');
          this._renderProfileDrawer(store.getState().player);
        });
      });
    }

    const saveBtn = document.getElementById('profile-save-name-btn');
    if (saveBtn) {
      saveBtn.onclick = () => {
        const val = nameInput.value.trim();
        if (val) {
          store.updatePlayer({ username: val });
          audio.play('SELECTION');
          alert('Call-sign updated successfully in database!');
        }
      };
    }
  }

  _renderRankStatsDrawer(p) {
    const total = p.wins + p.losses + p.draws;
    const wr = total > 0 ? Math.round((p.wins / total) * 100) : 0;

    const wrEl = document.getElementById('stats-winrate-num');
    const totalEl = document.getElementById('stats-total-matches');
    const winsEl = document.getElementById('stats-wins-num');
    const lossesEl = document.getElementById('stats-losses-num');
    const drawsEl = document.getElementById('stats-draws-num');
    const streakEl = document.getElementById('stats-current-streak');
    const bestStreakEl = document.getElementById('stats-best-streak');
    const eloEl = document.getElementById('stats-elo-num');
    const rankBadgeEl = document.getElementById('stats-rank-badge');

    if (wrEl) wrEl.textContent = `${wr}%`;
    if (totalEl) totalEl.textContent = total;
    if (winsEl) winsEl.textContent = p.wins;
    if (lossesEl) lossesEl.textContent = p.losses;
    if (drawsEl) drawsEl.textContent = p.draws;
    if (streakEl) streakEl.textContent = p.currentStreak;
    if (bestStreakEl) bestStreakEl.textContent = p.bestStreak;
    if (eloEl) eloEl.textContent = `${p.eloRating} ELO`;
    if (rankBadgeEl) rankBadgeEl.textContent = p.rankTier;

    const moves = p.moveStats || { rock: 0, paper: 0, scissors: 0 };
    const totalMoves = (moves.rock + moves.paper + moves.scissors) || 1;
    const rockPct = Math.round((moves.rock / totalMoves) * 100);
    const paperPct = Math.round((moves.paper / totalMoves) * 100);
    const scissorsPct = Math.round((moves.scissors / totalMoves) * 100);

    const rBar = document.getElementById('move-stat-rock-bar');
    const pBar = document.getElementById('move-stat-paper-bar');
    const sBar = document.getElementById('move-stat-scissors-bar');
    const rPctEl = document.getElementById('move-stat-rock-pct');
    const pPctEl = document.getElementById('move-stat-paper-pct');
    const sPctEl = document.getElementById('move-stat-scissors-pct');

    if (rBar) rBar.style.width = `${rockPct}%`;
    if (pBar) pBar.style.width = `${paperPct}%`;
    if (sBar) sBar.style.width = `${scissorsPct}%`;
    if (rPctEl) rPctEl.textContent = `${rockPct}% (${moves.rock})`;
    if (pPctEl) pPctEl.textContent = `${paperPct}% (${moves.paper})`;
    if (sPctEl) sPctEl.textContent = `${scissorsPct}% (${moves.scissors})`;

    const listContainer = document.getElementById('ladder-tiers-list');
    if (listContainer) {
      listContainer.innerHTML = CONFIG.RANKS.slice().reverse().map(rank => {
        const isCurrent = p.rankTier === rank.name;
        return `
          <div class="ladder-tier-row ${isCurrent ? 'current-player-tier' : ''}">
            <div style="display:flex;align-items:center;gap:0.75rem;">
              <span style="font-size:1.5rem;">${rank.badge}</span>
              <div>
                <div style="font-size:1.1rem;font-weight:900;color:${rank.color};">${rank.name}</div>
                <div style="font-size:0.75rem;color:var(--text-muted);font-family:var(--font-mono);">${rank.minElo}+ ELO Rating</div>
              </div>
            </div>
            ${isCurrent ? '<span class="tier-you-badge">YOUR RANK</span>' : ''}
          </div>
        `;
      }).join('');
    }
  }

  _renderCoinsDrawer(p, state) {
    const coinBalanceDisplay = document.getElementById('coins-drawer-balance');
    const dailyBonusBtn = document.getElementById('claim-daily-bonus-btn');
    const dailyBonusTimerText = document.getElementById('daily-bonus-timer-text');

    if (coinBalanceDisplay) {
      coinBalanceDisplay.textContent = p.rpsCoins.toLocaleString();
    }

    if (dailyBonusBtn && dailyBonusTimerText) {
      const isReady = store.isDailyBonusReady();
      if (isReady) {
        dailyBonusBtn.disabled = false;
        dailyBonusBtn.className = 'btn btn-amber btn-lg';
        dailyBonusBtn.textContent = '🎁 CLAIM DAILY +250 COINS';
        dailyBonusTimerText.textContent = 'Ready to claim right now!';
      } else {
        dailyBonusBtn.disabled = true;
        dailyBonusBtn.className = 'btn btn-ghost btn-lg';
        dailyBonusBtn.textContent = '✓ CLAIMED TODAY';
        dailyBonusTimerText.textContent = `Next bonus available in ${store.getDailyBonusTimeRemaining()}`;
      }

      dailyBonusBtn.onclick = async () => {
        const res = await store.claimDailyBonus();
        if (res.success) {
          audio.play('VICTORY');
          vfx.spawnVictoryConfetti();
          this._renderCoinsDrawer(store.getState().player, store.getState());
        } else {
          alert(res.error);
        }
      };
    }
  }

  _renderAchievementsDrawer(state) {
    const container = document.getElementById('drawer-achievements-list');
    if (!container) return;

    container.innerHTML = CONFIG.ACHIEVEMENTS.map(ach => {
      const entry = state.achievements[ach.id] || { unlocked: false, claimed: false };
      let btnHtml = '';

      if (entry.claimed) {
        btnHtml = `<span class="badge-claimed">✓ CLAIMED</span>`;
      } else if (entry.unlocked) {
        btnHtml = `<button class="btn btn-amber btn-sm ach-claim-btn" data-ach-id="${ach.id}">CLAIM +${ach.rewardCoins} RPS</button>`;
      } else {
        btnHtml = `<span class="badge-locked">🔒 LOCKED</span>`;
      }

      return `
        <div class="achievement-card ${entry.unlocked ? 'unlocked' : 'locked'}">
          <div class="ach-icon-box">${ach.icon}</div>
          <div class="ach-info">
            <div class="ach-title-row">
              <span class="ach-title">${ach.title}</span>
              <span class="ach-reward">+${ach.rewardCoins} RPS</span>
            </div>
            <div class="ach-desc">${ach.description}</div>
          </div>
          <div class="ach-action">
            ${btnHtml}
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.ach-claim-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-ach-id');
        const res = await store.claimAchievement(id);
        if (res.success) {
          audio.play('VICTORY');
          vfx.spawnVictoryConfetti();
          this._renderAchievementsDrawer(store.getState());
        } else {
          alert(res.error);
        }
      });
    });
  }

  _renderSettingsDrawer(s) {
    const soundToggle = document.getElementById('set-sound-toggle');
    const musicToggle = document.getElementById('set-music-toggle');
    const vfxToggle = document.getElementById('set-vfx-toggle');
    const scanlineToggle = document.getElementById('set-scanlines-toggle');
    const soundVol = document.getElementById('set-sound-vol');
    const musicVol = document.getElementById('set-music-vol');

    if (soundToggle) {
      soundToggle.checked = s.soundEnabled;
      soundToggle.onchange = (e) => {
        store.updateSettings({ soundEnabled: e.target.checked });
        audio.play('UI_CLICK');
      };
    }

    if (musicToggle) {
      musicToggle.checked = s.musicEnabled;
      musicToggle.onchange = (e) => {
        store.updateSettings({ musicEnabled: e.target.checked });
        audio.toggleBGM(e.target.checked);
      };
    }

    if (vfxToggle) {
      vfxToggle.checked = s.vfxEnabled;
      vfxToggle.onchange = (e) => {
        store.updateSettings({ vfxEnabled: e.target.checked });
      };
    }

    if (scanlineToggle) {
      scanlineToggle.checked = s.scanlinesEnabled !== false;
      scanlineToggle.onchange = (e) => {
        store.updateSettings({ scanlinesEnabled: e.target.checked });
        vfx.setScanlines(e.target.checked);
      };
    }

    if (soundVol) {
      soundVol.value = s.soundVolume;
      soundVol.oninput = (e) => {
        store.updateSettings({ soundVolume: parseFloat(e.target.value) });
      };
    }

    if (musicVol) {
      musicVol.value = s.musicVolume;
      musicVol.oninput = (e) => {
        const val = parseFloat(e.target.value);
        store.updateSettings({ musicVolume: val });
        audio.updateBgmVolume(val);
      };
    }

    const resetBtn = document.getElementById('set-reset-all-btn');
    if (resetBtn) {
      resetBtn.onclick = () => {
        if (confirm('Reset your profile combat stats in Supabase?')) {
          store.resetAll();
          audio.play('DEFEAT');
          this.closeAccountDrawer();
          this.navigateTo('home');
        }
      };
    }
  }

  // --- DAILY BONUS TIMER ---

  startDailyBonusTimer() {
    this.dailyBonusTimerInterval = setInterval(() => {
      if (this.activeDrawer === 'coins' && store.getState().isAuthenticated) {
        const timerText = document.getElementById('daily-bonus-timer-text');
        if (timerText && !store.isDailyBonusReady()) {
          timerText.textContent = `Next bonus available in ${store.getDailyBonusTimeRemaining()}`;
        }
      }
    }, 1000);
  }

  // --- KEYBOARD SHORTCUTS ---

  bindKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;

      if (this.currentPage === 'play' && store.getState().isAuthenticated) {
        if (e.key === '1' || e.key.toLowerCase() === 'r') {
          game.selectChoice('rock');
        } else if (e.key === '2' || e.key.toLowerCase() === 'p') {
          game.selectChoice('paper');
        } else if (e.key === '3' || e.key.toLowerCase() === 's') {
          game.selectChoice('scissors');
        } else if (e.code === 'Space') {
          const resultSeq = document.getElementById('result-sequence-container');
          if (resultSeq && resultSeq.classList.contains('active')) {
            game.rematch();
          }
        }
      }
    });
  }
}

export const ui = new UIController();
