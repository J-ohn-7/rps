/**
 * RPS - UI Controller, Router, View Rendering & Event Handlers
 * 4 Primary Views: Home, Play, Tournaments, Account
 */

import { store } from './state.js';
import { audio } from './audio.js';
import { vfx } from './vfx.js';
import { game } from './game.js';
import { serverApi } from './mockServer.js';

class UIController {
  constructor() {
    this.currentPage = 'home';
    this.currentAccountTab = 'profile';
    this.currentTournamentFilter = 'ALL';
    this.onlinePlayersInterval = null;
  }

  init() {
    this.bindNavigation();
    this.bindHomeEvents();
    this.bindGameEvents();
    this.bindTournamentsEvents();
    this.bindAccountEvents();
    this.bindKeyboardShortcuts();
<<<<<<< HEAD
=======
    this.startOnlinePlayerSimulation();
>>>>>>> be0bdd1fa34c2f9ff8f28d32c4f4dfeaa88fcf2d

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

  navigateTo(pageId, subTab = null) {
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

    // Page-specific triggers
    if (pageId === 'play') {
      game.startMatchmaking();
    } else if (pageId === 'tournaments') {
      this.renderTournamentsPage();
    } else if (pageId === 'account') {
      if (subTab) this.switchAccountTab(subTab);
      this.renderAccountPage();
    } else if (pageId === 'home') {
      this.renderHomePage();
    }
  }

  bindNavigation() {
    document.querySelectorAll('[data-navigate]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        const target = el.getAttribute('data-navigate');
        const [page, subTab] = target.split(':');
        this.navigateTo(page, subTab);
      });
    });

    const brandEl = document.querySelector('.brand-container');
    if (brandEl) {
      brandEl.addEventListener('click', () => this.navigateTo('home'));
    }

    const hudAvatar = document.getElementById('hud-account-btn');
    if (hudAvatar) {
      hudAvatar.addEventListener('click', () => this.navigateTo('account'));
    }
  }

  // --- HUD RENDERING ---

  renderHUD(state) {
    // RPS Coin Balance
    const coinEl = document.getElementById('hud-coin-amount');
    if (coinEl) {
      coinEl.textContent = state.player.rpsCoins.toLocaleString();
    }

    // Account Avatar
    const avatarEl = document.getElementById('hud-account-avatar-char');
    if (avatarEl) {
      avatarEl.textContent = state.player.avatar || '👤';
    }
  }

  renderCurrentView(state) {
    if (this.currentPage === 'home') this.renderHomePage();
    if (this.currentPage === 'tournaments') this.renderTournamentsPage();
    if (this.currentPage === 'account') this.renderAccountPage();
  }

  // --- HOME PAGE RENDERING & EVENTS ---

  renderHomePage() {
    const state = store.getState();
    const p = state.player;

<<<<<<< HEAD
=======
    // Online players
    const onlineEl = document.getElementById('home-online-count');
    if (onlineEl) {
      onlineEl.textContent = state.onlinePlayersCount.toLocaleString();
    }

>>>>>>> be0bdd1fa34c2f9ff8f28d32c4f4dfeaa88fcf2d
    // Home coin display
    const homeCoinEl = document.getElementById('home-coin-val');
    if (homeCoinEl) {
      homeCoinEl.textContent = p.rpsCoins.toLocaleString();
    }

    // Player status bar
    const homeRankEl = document.getElementById('home-player-rank');
    if (homeRankEl) homeRankEl.textContent = p.rank;

    const homeStreakEl = document.getElementById('home-player-streak');
    if (homeStreakEl) homeStreakEl.textContent = `🔥 ${p.currentStreak} STREAK`;

    // Featured Tournament Preview
    this.renderHomeFeaturedTournament();

    // Top 3 Leaderboard Preview
    this.renderHomeLeaderboardPreview();

    // Recent Battles Feed
    this.renderRecentBattlesFeed('home-battles-list');
  }

  renderHomeFeaturedTournament() {
    const container = document.getElementById('home-featured-tourn');
    if (!container) return;

    const state = store.getState();
    const featured = state.tournaments.find(t => t.isFeatured) || state.tournaments[0];

    if (!featured) return;

    container.innerHTML = `
      <div class="featured-tournament-card" style="margin-bottom: 2rem; width: 100%;">
        <div style="display:flex; flex-direction:column; gap:0.75rem;">
          <div style="font-size:1.5rem; font-weight:900; color:#fff;">${featured.name}</div>
          <div style="color:var(--text-muted); font-size:0.9rem;">${featured.format} • ${featured.startTimeText}</div>
          
          <div class="tourn-meta-grid" style="max-width:500px; margin: 0.5rem 0;">
            <div class="tourn-meta-item">
              <span class="tourn-meta-label">PRIZE POOL</span>
              <span class="tourn-meta-val prize">${featured.prizePool.toLocaleString()} RPS</span>
            </div>
            <div class="tourn-meta-item">
              <span class="tourn-meta-label">ENTRY FEE</span>
              <span class="tourn-meta-val">${featured.entryFee} RPS</span>
            </div>
            <div class="tourn-meta-item">
              <span class="tourn-meta-label">PLAYERS</span>
              <span class="tourn-meta-val">${featured.players}/${featured.maxPlayers}</span>
            </div>
          </div>

          <div style="display:flex; gap:1rem; align-items:center; margin-top:0.5rem; flex-wrap:wrap;">
            <button class="btn btn-amber ${featured.registered ? 'btn-ghost' : ''}" id="home-join-featured-btn">
              ${featured.registered ? '✓ REGISTERED' : `JOIN TOURNAMENT (${featured.entryFee} RPS)`}
            </button>
            <button class="btn btn-ghost" data-navigate="tournaments">
              VIEW ALL TOURNAMENTS →
            </button>
          </div>
        </div>
      </div>
    `;

    const joinBtn = document.getElementById('home-join-featured-btn');
    if (joinBtn && !featured.registered) {
      joinBtn.addEventListener('click', async () => {
        const res = await serverApi.joinTournament(featured.id);
        if (res.success) {
          audio.play('VICTORY');
          vfx.spawnVictoryConfetti();
          this.renderHomePage();
        } else {
          alert(res.error);
        }
      });
    }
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
    const battles = state.gameHistory.slice(0, 5);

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

  // --- TOURNAMENTS PAGE ---

  renderTournamentsPage() {
    const state = store.getState();
    const container = document.getElementById('tournaments-list-grid');
    if (!container) return;

    let list = state.tournaments;
    if (this.currentTournamentFilter !== 'ALL') {
      list = list.filter(t => t.status === this.currentTournamentFilter);
    }

    container.innerHTML = list.map(t => {
      const statusClass = t.status.toLowerCase();
      return `
        <div class="tournament-card">
          <div>
            <div class="tourn-header">
              <div>
                <div class="tourn-title">${t.name}</div>
                <div class="tourn-format">${t.format}</div>
              </div>
              <span class="tourn-badge ${statusClass}">${t.status}</span>
            </div>

            <div class="tourn-meta-grid" style="margin: 1.25rem 0;">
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
                <span class="tourn-meta-val">${t.players}/${t.maxPlayers}</span>
              </div>
            </div>
            
            <div style="font-size:0.8rem;color:var(--text-muted);font-family:var(--font-mono);">
              ⏱ ${t.startTimeText}
            </div>
          </div>

          <div>
            ${t.status === 'COMPLETED' ? `
              <button class="btn btn-ghost" style="width:100%;" disabled>TOURNAMENT ENDED</button>
            ` : t.registered ? `
              <button class="btn btn-ghost" style="width:100%;color:var(--neon-green);border-color:rgba(0,255,136,0.3);" disabled>✓ REGISTERED</button>
            ` : `
              <button class="btn btn-amber tourn-join-btn" data-tourn-id="${t.id}" style="width:100%;">
                REGISTER (${t.entryFee} RPS)
              </button>
            `}
          </div>
        </div>
      `;
    }).join('');

    // Bind Join buttons
    container.querySelectorAll('.tourn-join-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-tourn-id');
        const res = await serverApi.joinTournament(id);
        if (res.success) {
          audio.play('VICTORY');
          vfx.spawnVictoryConfetti();
          this.renderTournamentsPage();
        } else {
          alert(res.error);
        }
      });
    });

    // Render tournament leaderboard
    this.renderTournamentLeaderboard();
  }

  async renderTournamentLeaderboard() {
    const tableBody = document.getElementById('tournaments-leaderboard-rows');
    if (!tableBody) return;

    const list = await serverApi.fetchLeaderboard();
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
  }

  // --- ACCOUNT PAGE & SUB-TABS ---

  switchAccountTab(tabName) {
    this.currentAccountTab = tabName;
    audio.play('UI_CLICK');

<<<<<<< HEAD
    document.querySelectorAll('.account-tab-btn, .account-square-btn').forEach(btn => {
=======
    document.querySelectorAll('.account-tab-btn').forEach(btn => {
>>>>>>> be0bdd1fa34c2f9ff8f28d32c4f4dfeaa88fcf2d
      if (btn.getAttribute('data-account-tab') === tabName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    document.querySelectorAll('.account-section').forEach(sec => {
      sec.classList.remove('active');
    });

    const targetSection = document.getElementById(`account-sec-${tabName}`);
    if (targetSection) {
      targetSection.classList.add('active');
    }
  }

  renderAccountPage() {
    const state = store.getState();
    const p = state.player;
    const totalMatches = p.wins + p.losses + p.draws;
    const winRate = totalMatches > 0 ? Math.round((p.wins / totalMatches) * 100) : 0;

    // Profile Section
    const usernameEl = document.getElementById('account-username');
    const avatarEl = document.getElementById('account-avatar');
    const winsEl = document.getElementById('account-wins');
    const lossesEl = document.getElementById('account-losses');
    const drawsEl = document.getElementById('account-draws');
    const wrEl = document.getElementById('account-winrate');
    const streakEl = document.getElementById('account-streak');
    const bestStreakEl = document.getElementById('account-best-streak');
    const rankEl = document.getElementById('account-rank');

    if (usernameEl) usernameEl.textContent = p.username;
    if (avatarEl) avatarEl.textContent = p.avatar;
    if (winsEl) winsEl.textContent = p.wins;
    if (lossesEl) lossesEl.textContent = p.losses;
    if (drawsEl) drawsEl.textContent = p.draws;
    if (wrEl) wrEl.textContent = `${winRate}%`;
    if (streakEl) streakEl.textContent = p.currentStreak;
    if (bestStreakEl) bestStreakEl.textContent = p.bestStreak;
    if (rankEl) rankEl.textContent = p.rank;

    // Balances Section (Separate Currencies)
    const coinBalEl = document.getElementById('account-rps-coins-val');
    const cashBalEl = document.getElementById('account-cash-val');

    if (coinBalEl) coinBalEl.textContent = `${p.rpsCoins.toLocaleString()} RPS`;
    if (cashBalEl) cashBalEl.textContent = `$${p.cash.toFixed(2)}`;

    // Game History
    const gameHistoryList = document.getElementById('account-game-history-list');
    if (gameHistoryList) {
      if (state.gameHistory.length === 0) {
        gameHistoryList.innerHTML = `<div style="text-align:center;color:var(--text-muted);padding:1rem;">No recent matches recorded.</div>`;
      } else {
        gameHistoryList.innerHTML = state.gameHistory.map(b => {
          const isWinner = b.winner === p.username;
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
                <span class="coin-amount" style="color:${b.rpsCoinsDelta >= 0 ? 'var(--neon-green)' : 'var(--neon-crimson)'};">
                  ${b.rpsCoinsDelta >= 0 ? '+' : ''}${b.rpsCoinsDelta} RPS
                </span>
                <span class="battle-time">${b.time}</span>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // Tournament History
    const tourHistoryList = document.getElementById('account-tourn-history-list');
    if (tourHistoryList) {
      if (state.tournamentHistory.length === 0) {
        tourHistoryList.innerHTML = `<div style="text-align:center;color:var(--text-muted);padding:1rem;">No tournaments entered yet.</div>`;
      } else {
        tourHistoryList.innerHTML = state.tournamentHistory.map(th => `
          <div class="battle-row">
            <div class="battle-players">
              <span class="player-tag">${th.tournamentName}</span>
              <span class="battle-time">${th.date}</span>
            </div>
            <div class="battle-outcome">
              <span class="rank-badge-sm" style="color:var(--neon-amber);">${th.placement}</span>
              ${th.winnings > 0 ? `<span class="coin-amount" style="color:var(--neon-green);">+${th.winnings} RPS</span>` : ''}
              <span class="outcome-badge win">${th.status}</span>
            </div>
          </div>
        `).join('');
      }
    }
  }

  bindAccountEvents() {
<<<<<<< HEAD
    // Tab switching (Square Buttons & Sub-Tabs)
    document.querySelectorAll('[data-account-tab]').forEach(btn => {
=======
    // Tab switching
    document.querySelectorAll('.account-tab-btn').forEach(btn => {
>>>>>>> be0bdd1fa34c2f9ff8f28d32c4f4dfeaa88fcf2d
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-account-tab');
        this.switchAccountTab(tab);
      });
    });

    // Edit Call-sign
    const editBtn = document.getElementById('edit-callsign-btn');
    if (editBtn) {
      editBtn.addEventListener('click', () => {
        const current = store.getState().player.username;
        const newName = prompt('Enter your Competitive Call-sign:', current);
        if (newName && newName.trim()) {
          store.updatePlayer({ username: newName.trim() });
          audio.play('SELECTION');
        }
      });
    }

    // Settings Controls inside Account
    const s = store.getState().settings;
    const soundToggle = document.getElementById('acc-sound-toggle');
    const musicToggle = document.getElementById('acc-music-toggle');
    const vfxToggle = document.getElementById('acc-vfx-toggle');
<<<<<<< HEAD
=======
    const shakeToggle = document.getElementById('acc-shake-toggle');
>>>>>>> be0bdd1fa34c2f9ff8f28d32c4f4dfeaa88fcf2d
    const glitchToggle = document.getElementById('acc-glitch-toggle');
    const soundVol = document.getElementById('acc-sound-vol');
    const musicVol = document.getElementById('acc-music-vol');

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

<<<<<<< HEAD
=======
    if (shakeToggle) {
      shakeToggle.checked = s.screenShakeEnabled;
      shakeToggle.addEventListener('change', (e) => {
        store.updateSettings({ screenShakeEnabled: e.target.checked });
      });
    }

>>>>>>> be0bdd1fa34c2f9ff8f28d32c4f4dfeaa88fcf2d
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

    // Reset Demo Data
    const resetBtn = document.getElementById('acc-reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm('Reset all competitive game progress and restore demo state?')) {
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
<<<<<<< HEAD
=======

  // --- ONLINE PLAYERS FLUCTUATION SIMULATION ---

  startOnlinePlayerSimulation() {
    this.onlinePlayersInterval = setInterval(() => {
      const delta = Math.floor(Math.random() * 7) - 3;
      store.updateOnlineCount(delta);
    }, 4000);
  }
>>>>>>> be0bdd1fa34c2f9ff8f28d32c4f4dfeaa88fcf2d
}

export const ui = new UIController();
