/**
 * RPS - UI Controller, Router, View Rendering & Event Handlers
 */

import { store } from './state.js';
import { audio } from './audio.js';
import { vfx } from './vfx.js';
import { wallet } from './wallet.js';
import { game } from './game.js';
import { serverApi } from './mockServer.js';

class UIController {
  constructor() {
    this.currentPage = 'home';
    this.onlinePlayersInterval = null;
  }

  init() {
    this.bindNavigation();
    this.bindHomeEvents();
    this.bindGameEvents();
    this.bindWalletEvents();
    this.bindSettingsEvents();
    this.bindProfileEvents();
    this.bindKeyboardShortcuts();
    this.startOnlinePlayerSimulation();

    // Subscribe to state changes
    store.subscribe((state) => {
      this.renderHUD(state);
      this.renderCurrentView(state);
    });

    // Initial render
    this.navigateTo('home');
    this.renderHUD(store.getState());
  }

  // --- ROUTER & NAVIGATION ---

  navigateTo(pageId) {
    this.currentPage = pageId;
    audio.play('UI_CLICK');

    // Update Nav links
    document.querySelectorAll('.nav-link, .mobile-nav-item').forEach(el => {
      if (el.getAttribute('data-page') === pageId) {
        el.classList.add('active');
      } else {
        el.classList.remove('active');
      }
    });

    // Switch Page View
    document.querySelectorAll('.page-view').forEach(view => {
      view.classList.remove('active');
    });

    const targetView = document.getElementById(`page-${pageId}`);
    if (targetView) {
      targetView.classList.add('active');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Page-specific trigger
    if (pageId === 'play') {
      game.startMatchmaking();
    } else if (pageId === 'leaderboard') {
      this.renderLeaderboardPage();
    } else if (pageId === 'profile') {
      this.renderProfilePage();
    } else if (pageId === 'wallet') {
      this.renderWalletPage();
    } else if (pageId === 'home') {
      this.renderHomePage();
    }
  }

  bindNavigation() {
    document.querySelectorAll('[data-navigate]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        const page = el.getAttribute('data-navigate');
        this.navigateTo(page);
      });
    });

    const brandEl = document.querySelector('.brand-container');
    if (brandEl) {
      brandEl.addEventListener('click', () => this.navigateTo('home'));
    }
  }

  // --- HUD RENDERING ---

  renderHUD(state) {
    // RPS Coin Chip
    const coinEl = document.getElementById('hud-coin-amount');
    if (coinEl) {
      coinEl.textContent = state.player.rpsCoins.toLocaleString();
    }

    // Wallet Status Button in Header
    const walletBtn = document.getElementById('hud-wallet-btn');
    if (walletBtn) {
      if (state.wallet.connected) {
        walletBtn.innerHTML = `
          <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#00ff88;box-shadow:0 0 6px #00ff88;"></span>
          ${wallet.formatAddress(state.wallet.address)}
        `;
        walletBtn.className = 'btn btn-ghost btn-sm';
      } else {
        walletBtn.innerHTML = `
          <svg style="width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;" viewBox="0 0 24 24"><path d="M19 7h-1V6a3 3 0 0 0-3-3H5a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3v-8a3 3 0 0 0-3-3zm-1 9h-2a1 1 0 0 1 0-2h2v2z"/></svg>
          CONNECT
        `;
        walletBtn.className = 'btn btn-primary btn-sm';
      }
    }
  }

  renderCurrentView(state) {
    if (this.currentPage === 'home') this.renderHomePage();
    if (this.currentPage === 'profile') this.renderProfilePage();
    if (this.currentPage === 'wallet') this.renderWalletPage();
  }

  // --- HOME PAGE RENDERING & EVENTS ---

  renderHomePage() {
    const state = store.getState();

    // Online players
    const onlineEl = document.getElementById('home-online-count');
    if (onlineEl) {
      onlineEl.textContent = state.onlinePlayersCount.toLocaleString();
    }

    // Home coin display
    const homeCoinEl = document.getElementById('home-coin-val');
    if (homeCoinEl) {
      homeCoinEl.textContent = state.player.rpsCoins.toLocaleString();
    }

    // Top 3 Leaderboard Preview
    this.renderHomeLeaderboardPreview();

    // Recent Battles Feed
    this.renderRecentBattlesFeed('home-battles-list');
  }

  async renderHomeLeaderboardPreview() {
    const previewContainer = document.getElementById('home-leaderboard-preview');
    if (!previewContainer) return;

    const list = await serverApi.fetchLeaderboard();
    const top3 = list.slice(0, 3);

    previewContainer.innerHTML = top3.map((p, idx) => {
      const medals = ['🥇', '🥈', '🥉'];
      const glowClasses = ['gold-glow', 'silver-glow', 'bronze-glow'];
      return `
        <div class="battle-row ${glowClasses[idx]}">
          <div class="battle-players">
            <span style="font-size:1.2rem;">${medals[idx]}</span>
            <span style="font-size:1.2rem;">${p.avatar}</span>
            <span class="player-tag">${p.username}</span>
          </div>
          <div class="battle-outcome">
            <span class="outcome-badge win">${p.winRate}% WR</span>
            <span class="coin-amount" style="color:var(--neon-amber);font-size:0.85rem;">${p.wins} WINS</span>
          </div>
        </div>
      `;
    }).join('');
  }

  renderRecentBattlesFeed(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const state = store.getState();
    const battles = state.recentBattles.slice(0, 5);

    if (battles.length === 0) {
      container.innerHTML = `<div style="text-align:center;color:var(--text-muted);padding:1rem;">No recent matches recorded.</div>`;
      return;
    }

    container.innerHTML = battles.map(b => {
      const isWinner = b.winner === state.player.username;
      const isDraw = b.winner === 'DRAW';
      const badgeClass = isDraw ? 'draw' : (isWinner ? 'win' : 'loss');
      const badgeText = isDraw ? 'DRAW' : (isWinner ? 'VICTORY' : 'DEFEAT');

      return `
        <div class="battle-row">
          <div class="battle-players">
            <span class="player-tag">${b.player1}</span>
            <span class="vs-badge">VS</span>
            <span class="player-tag">${b.player2}</span>
          </div>
          <div class="battle-outcome">
            <span class="outcome-badge ${badgeClass}">${badgeText}</span>
            <span class="battle-time">${b.time}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  bindHomeEvents() {
    const playBtn = document.getElementById('home-play-btn');
    if (playBtn) {
      playBtn.addEventListener('click', () => this.navigateTo('play'));
    }
  }

  // --- GAME EVENTS & CHOICES ---

  bindGameEvents() {
    // Choice cards click
    document.querySelectorAll('.choice-card').forEach(card => {
      card.addEventListener('click', () => {
        const choice = card.getAttribute('data-choice');
        game.selectChoice(choice);
      });
    });

    // Rematch button
    const rematchBtn = document.getElementById('rematch-btn');
    if (rematchBtn) {
      rematchBtn.addEventListener('click', () => game.rematch());
    }

    // Back to home button
    const backHomeBtn = document.getElementById('back-home-btn');
    if (backHomeBtn) {
      backHomeBtn.addEventListener('click', () => this.navigateTo('home'));
    }
  }

  // --- PROFILE PAGE ---

  renderProfilePage() {
    const p = store.getState().player;
    const totalMatches = p.wins + p.losses + p.draws;
    const winRate = totalMatches > 0 ? Math.round((p.wins / totalMatches) * 100) : 0;

    const usernameEl = document.getElementById('profile-username');
    const avatarEl = document.getElementById('profile-avatar');
    const winsEl = document.getElementById('profile-wins');
    const lossesEl = document.getElementById('profile-losses');
    const wrEl = document.getElementById('profile-winrate');
    const streakEl = document.getElementById('profile-streak');
    const bestStreakEl = document.getElementById('profile-best-streak');
    const rankEl = document.getElementById('profile-rank');

    if (usernameEl) usernameEl.textContent = p.username;
    if (avatarEl) avatarEl.textContent = p.avatar;
    if (winsEl) winsEl.textContent = p.wins;
    if (lossesEl) lossesEl.textContent = p.losses;
    if (wrEl) wrEl.textContent = `${winRate}%`;
    if (streakEl) streakEl.textContent = p.currentStreak;
    if (bestStreakEl) bestStreakEl.textContent = p.bestStreak;
    if (rankEl) rankEl.textContent = p.rank;

    this.renderRecentBattlesFeed('profile-matches-list');
  }

  bindProfileEvents() {
    const editBtn = document.getElementById('edit-profile-btn');
    if (editBtn) {
      editBtn.addEventListener('click', () => {
        const current = store.getState().player.username;
        const newName = prompt('Enter your Cyber Arena Call-sign:', current);
        if (newName && newName.trim()) {
          store.updatePlayer({ username: newName.trim() });
          audio.play('SELECTION');
        }
      });
    }
  }

  // --- LEADERBOARD PAGE ---

  async renderLeaderboardPage() {
    const tableBody = document.getElementById('leaderboard-rows');
    if (!tableBody) return;

    tableBody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--neon-cyan);">Accessing Global Holographic Rankings...</td></tr>`;

    const list = await serverApi.fetchLeaderboard();
    const p = store.getState().player;
    const total = p.wins + p.losses + p.draws;
    const playerWr = total > 0 ? Math.round((p.wins / total) * 100) : 0;

    tableBody.innerHTML = list.map((item) => {
      const isTop3 = item.rank <= 3;
      const rankBadges = { 1: '🥇 GOLD', 2: '🥈 SILVER', 3: '🥉 BRONZE' };
      const rankDisplay = isTop3 ? `<span class="rank-podium-badge rank-${item.rank}">${rankBadges[item.rank]}</span>` : `#${item.rank}`;

      return `
        <tr class="${isTop3 ? 'top-tier-row' : ''}">
          <td style="font-family:var(--font-mono);font-weight:800;">${rankDisplay}</td>
          <td>
            <div style="display:flex;align-items:center;gap:0.75rem;">
              <span style="font-size:1.3rem;">${item.avatar}</span>
              <span style="font-family:var(--font-display);font-weight:800;color:#fff;">${item.username}</span>
            </div>
          </td>
          <td style="font-family:var(--font-mono);font-weight:700;color:var(--neon-green);">${item.wins}</td>
          <td style="font-family:var(--font-mono);font-weight:700;">${item.winRate}%</td>
          <td style="font-family:var(--font-mono);font-weight:700;color:var(--neon-amber);">🔥 ${item.streak}</td>
          <td style="font-family:var(--font-mono);font-weight:700;color:var(--neon-cyan);">${item.coins.toLocaleString()} RPS</td>
        </tr>
      `;
    }).join('');
  }

  // --- WALLET PAGE ---

  renderWalletPage() {
    const state = store.getState();
    const w = state.wallet;
    const p = state.player;

    const balanceEl = document.getElementById('wallet-coin-balance');
    const usdValEl = document.getElementById('wallet-usd-val');
    const addrEl = document.getElementById('wallet-address-display');
    const netEl = document.getElementById('wallet-network-display');
    const statusBtn = document.getElementById('wallet-page-action-btn');

    if (balanceEl) balanceEl.textContent = p.rpsCoins.toLocaleString();
    if (usdValEl) usdValEl.textContent = `$${(p.rpsCoins * w.rpsPriceUsd).toFixed(2)} USD`;
    
    if (w.connected) {
      if (addrEl) addrEl.textContent = w.address;
      if (netEl) netEl.textContent = w.network;
      if (statusBtn) {
        statusBtn.textContent = 'DISCONNECT WALLET';
        statusBtn.className = 'btn btn-crimson';
        statusBtn.onclick = () => wallet.disconnect();
      }
    } else {
      if (addrEl) addrEl.textContent = 'Wallet Not Connected';
      if (netEl) netEl.textContent = 'Disconnected';
      if (statusBtn) {
        statusBtn.textContent = 'CONNECT WEB3 WALLET';
        statusBtn.className = 'btn btn-primary';
        statusBtn.onclick = () => wallet.openConnectModal();
      }
    }

    // Render Transactions
    const txContainer = document.getElementById('wallet-tx-list');
    if (txContainer) {
      if (w.transactions.length === 0) {
        txContainer.innerHTML = `<div style="text-align:center;color:var(--text-muted);padding:1rem;">No transactions recorded.</div>`;
      } else {
        txContainer.innerHTML = w.transactions.map(tx => `
          <div class="battle-row">
            <div class="battle-players">
              <span class="player-tag">${tx.type}</span>
              <span class="battle-time">${tx.time}</span>
            </div>
            <div class="battle-outcome">
              <span class="coin-amount" style="color:${tx.amount > 0 ? 'var(--neon-green)' : 'var(--neon-crimson)'};">
                ${tx.amount > 0 ? '+' : ''}${tx.amount} RPS
              </span>
              <span class="rank-badge-sm">${tx.hash}</span>
            </div>
          </div>
        `).join('');
      }
    }
  }

  bindWalletEvents() {
    // HUD Connect button
    const hudWalletBtn = document.getElementById('hud-wallet-btn');
    if (hudWalletBtn) {
      hudWalletBtn.addEventListener('click', () => {
        if (store.getState().wallet.connected) {
          this.navigateTo('wallet');
        } else {
          wallet.openConnectModal();
        }
      });
    }

    // Modal close buttons
    document.querySelectorAll('.modal-close, .modal-backdrop').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target === el) {
          document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.remove('active'));
        }
      });
    });

    // Wallet option clicks
    document.querySelectorAll('.wallet-option').forEach(opt => {
      opt.addEventListener('click', () => {
        const provider = opt.getAttribute('data-provider');
        wallet.connect(provider);
      });
    });

    // Deposit Button
    const depositBtn = document.getElementById('wallet-deposit-btn');
    if (depositBtn) {
      depositBtn.addEventListener('click', () => wallet.openDepositModal());
    }

    // Confirm Deposit Form
    const depositForm = document.getElementById('deposit-form');
    if (depositForm) {
      depositForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('deposit-amount-input');
        if (input && input.value) {
          await wallet.handleDeposit(input.value);
          input.value = '';
        }
      });
    }

    // Withdraw Button
    const withdrawBtn = document.getElementById('wallet-withdraw-btn');
    if (withdrawBtn) {
      withdrawBtn.addEventListener('click', () => wallet.openWithdrawModal());
    }

    // Confirm Withdraw Form
    const withdrawForm = document.getElementById('withdraw-form');
    if (withdrawForm) {
      withdrawForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const amtInput = document.getElementById('withdraw-amount-input');
        const addrInput = document.getElementById('withdraw-addr-input');
        if (amtInput && amtInput.value) {
          const res = await wallet.handleWithdraw(amtInput.value, addrInput ? addrInput.value : '0xMock');
          if (res?.error) {
            alert(res.error);
          } else {
            amtInput.value = '';
          }
        }
      });
    }
  }

  // --- SETTINGS EVENTS ---

  bindSettingsEvents() {
    const s = store.getState().settings;

    const soundToggle = document.getElementById('setting-sound-toggle');
    const musicToggle = document.getElementById('setting-music-toggle');
    const vfxToggle = document.getElementById('setting-vfx-toggle');
    const shakeToggle = document.getElementById('setting-shake-toggle');
    const glitchToggle = document.getElementById('setting-glitch-toggle');
    const soundVol = document.getElementById('setting-sound-vol');
    const musicVol = document.getElementById('setting-music-vol');

    if (soundToggle) {
      soundToggle.checked = s.soundEnabled;
      soundToggle.addEventListener('change', (e) => {
        store.updateSettings({ soundEnabled: e.target.checked });
        audio.play('UI_CLICK');
      });
    }

    if (musicToggle) {
      musicToggle.checked = s.musicEnabled;
      musicToggle.addEventListener('change', (e) => {
        store.updateSettings({ musicEnabled: e.target.checked });
        audio.toggleBGM(e.target.checked);
      });
    }

    if (vfxToggle) {
      vfxToggle.checked = s.vfxEnabled;
      vfxToggle.addEventListener('change', (e) => {
        store.updateSettings({ vfxEnabled: e.target.checked });
      });
    }

    if (shakeToggle) {
      shakeToggle.checked = s.screenShakeEnabled;
      shakeToggle.addEventListener('change', (e) => {
        store.updateSettings({ screenShakeEnabled: e.target.checked });
      });
    }

    if (glitchToggle) {
      glitchToggle.checked = s.glitchEffectsEnabled;
      glitchToggle.addEventListener('change', (e) => {
        store.updateSettings({ glitchEffectsEnabled: e.target.checked });
      });
    }

    if (soundVol) {
      soundVol.value = s.soundVolume;
      soundVol.addEventListener('input', (e) => {
        store.updateSettings({ soundVolume: parseFloat(e.target.value) });
      });
    }

    if (musicVol) {
      musicVol.value = s.musicVolume;
      musicVol.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        store.updateSettings({ musicVolume: val });
        audio.updateBgmVolume(val);
      });
    }

    // Reset Data / Logout
    const resetBtn = document.getElementById('setting-reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to reset all game progress and wallet data?')) {
          store.resetAll();
          audio.play('DEFEAT');
          this.navigateTo('home');
        }
      });
    }
  }

  // --- KEYBOARD SHORTCUTS ---

  bindKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      // Don't intercept if typing in an input
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;

      if (this.currentPage === 'play') {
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

  // --- ONLINE PLAYERS FLUCTUATION SIMULATION ---

  startOnlinePlayerSimulation() {
    this.onlinePlayersInterval = setInterval(() => {
      const delta = Math.floor(Math.random() * 7) - 3;
      store.updateOnlineCount(delta);
    }, 4000);
  }
}

export const ui = new UIController();
