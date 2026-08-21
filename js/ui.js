/**
 * RPS - UI Controller, Navigation Router & Interactive Platform Renderer
 * Manages responsive view transitions, tournament bracket modals, account control center drawers,
 * dynamic leaderboard rankings, daily login bonus timer, achievements, and HUD updates.
 */

import { CONFIG } from './config.js';
import { store } from './state.js';
import { audio } from './audio.js';
import { vfx } from './vfx.js';
import { game } from './game.js';
import { serverApi } from './mockServer.js';

class UIController {
  constructor() {
    this.currentPage = 'home';
    this.currentTournamentFilter = 'ALL';
    this.activeDrawer = null;
    this.dailyBonusTimerInterval = null;
    this.activeBracketTournId = null;
  }

  init() {
    this.bindNavigation();
    this.bindHomeEvents();
    this.bindGameEvents();
    this.bindTournamentsEvents();
    this.bindAccountEvents();
    this.bindKeyboardShortcuts();
    this.startDailyBonusTimer();

    // Subscribe to reactive state updates
    store.subscribe((state) => {
      this.renderHUD(state);
      this.renderCurrentView(state);
      if (this.activeDrawer) {
        this.renderDrawerContent(this.activeDrawer, state);
      }
    });

    // Handle Custom Navigation Events (from Game rematch, etc.)
    window.addEventListener('rps:navigate', (e) => {
      if (e.detail?.page) {
        this.navigateTo(e.detail.page);
      }
    });

    // Initial render
    this.navigateTo('home');
    this.renderHUD(store.getState());
  }

  // --- ROUTER & PAGE NAVIGATION ---

  navigateTo(pageId) {
    this.currentPage = pageId;
    audio.play('UI_CLICK');

    // Close any open drawers
    this.closeAccountDrawer();

    // Update Nav links (Desktop HUD & Mobile Bottom HUD)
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

    // Page-specific initializers
    if (pageId === 'play') {
      game.startMatchmaking();
    } else if (pageId === 'tournaments') {
      this.renderTournamentsPage();
    } else if (pageId === 'account') {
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
        this.navigateTo(target);
      });
    });

    const brandEl = document.querySelector('.brand-container');
    if (brandEl) {
      brandEl.addEventListener('click', () => this.navigateTo('home'));
    }

    const hudCoinChip = document.getElementById('hud-coin-chip');
    if (hudCoinChip) {
      hudCoinChip.addEventListener('click', () => {
        this.navigateTo('account');
        setTimeout(() => this.openAccountDrawer('coins'), 150);
      });
    }

    const hudAvatar = document.getElementById('hud-account-btn');
    if (hudAvatar) {
      hudAvatar.addEventListener('click', () => this.navigateTo('account'));
    }
  }

  // --- HUD RENDERING ---

  renderHUD(state) {
    const p = state.player;

    // Coin balance
    const coinEl = document.getElementById('hud-coin-amount');
    if (coinEl) {
      coinEl.textContent = p.rpsCoins.toLocaleString();
    }

    // Account Avatar & Rank
    const avatarEl = document.getElementById('hud-account-avatar-char');
    if (avatarEl) {
      avatarEl.textContent = p.avatar || '⚡';
    }

    const rankBadgeEl = document.getElementById('hud-rank-badge');
    if (rankBadgeEl) {
      rankBadgeEl.textContent = p.rankTier;
    }
  }

  renderCurrentView(state) {
    if (this.currentPage === 'home') this.renderHomePage();
    if (this.currentPage === 'tournaments') this.renderTournamentsPage();
    if (this.currentPage === 'account') this.renderAccountPage();
  }

  // ==========================================================================
  // HOME PAGE DASHBOARD
  // ==========================================================================

  renderHomePage() {
    const state = store.getState();
    const p = state.player;

    // Status Card
    const homeAvatar = document.getElementById('home-status-avatar');
    const homeName = document.getElementById('home-status-name');
    const homeRankBadge = document.getElementById('home-status-rank');
    const homeEloVal = document.getElementById('home-status-elo');
    const homeStreakBadge = document.getElementById('home-status-streak');
    const homeEloProgress = document.getElementById('home-elo-progress-bar');
    const homeEloNextText = document.getElementById('home-elo-next-text');

    if (homeAvatar) homeAvatar.textContent = p.avatar;
    if (homeName) homeName.textContent = p.username;
    if (homeRankBadge) homeRankBadge.textContent = p.rankTier;
    if (homeEloVal) homeEloVal.textContent = `${p.eloRating} ELO`;
    if (homeStreakBadge) homeStreakBadge.textContent = `🔥 ${p.currentStreak} WIN STREAK`;

    // Calculate ELO progression to next rank
    const currentRank = CONFIG.RANKS.find(r => r.name === p.rankTier) || CONFIG.RANKS[0];
    const nextRankIndex = CONFIG.RANKS.findIndex(r => r.name === p.rankTier) + 1;
    const nextRank = CONFIG.RANKS[nextRankIndex];

    if (nextRank && homeEloProgress && homeEloNextText) {
      const range = nextRank.minElo - currentRank.minElo;
      const progress = Math.max(0, Math.min(100, ((p.eloRating - currentRank.minElo) / range) * 100));
      homeEloProgress.style.width = `${progress}%`;
      const ptsRemaining = Math.max(0, nextRank.minElo - p.eloRating);
      homeEloNextText.textContent = `${ptsRemaining} ELO to ${nextRank.name}`;
    } else if (homeEloNextText && homeEloProgress) {
      homeEloProgress.style.width = '100%';
      homeEloNextText.textContent = 'MAX TIER REACHED';
    }

    // Quick Stats
    const totalMatches = p.wins + p.losses + p.draws;
    const winRate = totalMatches > 0 ? Math.round((p.wins / totalMatches) * 100) : 0;
    const wrEl = document.getElementById('home-stat-winrate');
    const winsEl = document.getElementById('home-stat-wins');
    const coinsEl = document.getElementById('home-stat-coins');
    if (wrEl) wrEl.textContent = `${winRate}%`;
    if (winsEl) winsEl.textContent = `${p.wins}W / ${p.losses}L`;
    if (coinsEl) coinsEl.textContent = p.rpsCoins.toLocaleString();

    // Render Daily Missions
    this.renderHomeDailyMissions();

    // Render Featured Tournament Banner
    this.renderHomeFeaturedTournament();

    // Render Recent Matches
    this.renderRecentBattlesFeed('home-recent-battles-list');

    // Render Top 3 Ladder Preview
    this.renderHomeLeaderboardPreview();
  }

  renderHomeDailyMissions() {
    const container = document.getElementById('home-daily-missions-list');
    if (!container) return;

    const state = store.getState();
    container.innerHTML = CONFIG.DAILY_MISSIONS.map(dm => {
      const entry = state.dailyMissions[dm.id] || { progress: 0, completed: false, claimed: false };
      const pct = Math.min(100, Math.round((entry.progress / dm.target) * 100));

      let actionHtml = '';
      if (entry.claimed) {
        actionHtml = `<span class="badge-claimed">✓ CLAIMED</span>`;
      } else if (entry.completed) {
        actionHtml = `<button class="btn btn-primary btn-sm dm-claim-btn" data-dm-id="${dm.id}">CLAIM +${dm.rewardCoins} RPS</button>`;
      } else {
        actionHtml = `<span class="dm-progress-text">${entry.progress}/${dm.target}</span>`;
      }

      return `
        <div class="mission-card ${entry.completed ? 'completed' : ''}">
          <div class="mission-info">
            <div class="mission-title-row">
              <span class="mission-title">${dm.title}</span>
              <span class="mission-reward">+${dm.rewardCoins} RPS</span>
            </div>
            <div class="mission-desc">${dm.description}</div>
            <div class="mission-progress-track">
              <div class="mission-progress-fill" style="width: ${pct}%;"></div>
            </div>
          </div>
          <div class="mission-action">
            ${actionHtml}
          </div>
        </div>
      `;
    }).join('');

    // Bind Claim Buttons
    container.querySelectorAll('.dm-claim-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-dm-id');
        const res = store.claimDailyMission(id);
        if (res.success) {
          audio.play('VICTORY');
          vfx.spawnVictoryConfetti();
          this.renderHomePage();
        }
      });
    });
  }

  renderHomeFeaturedTournament() {
    const container = document.getElementById('home-featured-tourn');
    if (!container) return;

    const state = store.getState();
    const featured = state.tournaments.find(t => t.isFeatured) || state.tournaments[0];
    if (!featured) return;

    let actionBtnHtml = '';
    if (featured.status === 'COMPLETED') {
      actionBtnHtml = `<button class="btn btn-ghost btn-sm" disabled>TOURNAMENT CONCLUDED</button>`;
    } else if (featured.registered) {
      actionBtnHtml = `
        <button class="btn btn-primary btn-sm" id="home-tourn-view-bracket-btn">
          ⚔️ VIEW BRACKET / PLAY
        </button>
      `;
    } else {
      actionBtnHtml = `
        <button class="btn btn-amber btn-sm" id="home-tourn-join-btn">
          🏆 ENTER TOURNAMENT (${featured.entryFee} RPS)
        </button>
      `;
    }

    container.innerHTML = `
      <div class="featured-tournament-card">
        <div class="featured-tourn-header">
          <div>
            <div style="display:flex;align-items:center;gap:0.6rem;margin-bottom:0.25rem;">
              <span class="tourn-badge upcoming">FEATURED EVENT</span>
              <span class="tourn-badge live">8-PLAYER KNOCKOUT</span>
            </div>
            <h3 class="featured-tourn-title">${featured.name}</h3>
            <div style="color:var(--text-muted);font-size:0.85rem;font-family:var(--font-mono);">${featured.format}</div>
          </div>
          <div class="featured-prize-box">
            <span style="font-size:0.7rem;color:var(--text-muted);font-family:var(--font-display);font-weight:700;">PRIZE POOL</span>
            <span style="font-size:1.4rem;font-family:var(--font-mono);font-weight:900;color:var(--neon-amber);">${featured.prizePool.toLocaleString()} RPS</span>
          </div>
        </div>

        <div class="featured-tourn-footer">
          <div class="featured-meta-row">
            <span class="meta-pill">Entry: <strong>${featured.entryFee} RPS</strong></span>
            <span class="meta-pill">Status: <strong>${featured.status}</strong></span>
          </div>
          <div class="featured-action-wrap">
            ${actionBtnHtml}
          </div>
        </div>
      </div>
    `;

    const joinBtn = document.getElementById('home-tourn-join-btn');
    if (joinBtn) {
      joinBtn.addEventListener('click', async () => {
        const res = await serverApi.joinTournament(featured.id);
        if (res.success) {
          audio.play('VICTORY');
          vfx.spawnVictoryConfetti();
          this.renderHomePage();
          this.openTournamentBracketModal(featured.id);
        } else {
          alert(res.error);
        }
      });
    }

    const viewBracketBtn = document.getElementById('home-tourn-view-bracket-btn');
    if (viewBracketBtn) {
      viewBracketBtn.addEventListener('click', () => {
        this.openTournamentBracketModal(featured.id);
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
            <span style="font-size:1.15rem;">${medals[idx]}</span>
            <span style="font-size:1.15rem;">${p.avatar}</span>
            <span class="player-tag ${p.isPlayer ? 'highlight-player' : ''}">${p.username} ${p.isPlayer ? '(YOU)' : ''}</span>
          </div>
          <div class="battle-outcome">
            <span class="outcome-badge win">${p.winRate}% WR</span>
            <span class="coin-amount" style="color:var(--neon-cyan);font-size:0.85rem;">${p.elo} ELO</span>
          </div>
        </div>
      `;
    }).join('');
  }

  renderRecentBattlesFeed(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const state = store.getState();
    const battles = state.gameHistory.slice(0, 4);

    if (battles.length === 0) {
      container.innerHTML = `<div style="text-align:center;color:var(--text-muted);padding:1.5rem 1rem;font-size:0.9rem;">No matches played yet. Click "Play RPS Now" to duel!</div>`;
      return;
    }

    container.innerHTML = battles.map(b => {
      const isWinner = b.winner === state.player.username;
      const isDraw = b.winner === 'DRAW';
      const badgeClass = isDraw ? 'draw' : (isWinner ? 'win' : 'loss');
      const badgeText = isDraw ? 'DRAW' : (isWinner ? 'VICTORY' : 'DEFEAT');

      const icons = { rock: '🪨', paper: '📄', scissors: '✂️' };
      const p1ChoiceIcon = icons[b.choice1] || '';
      const p2ChoiceIcon = icons[b.choice2] || '';

      return `
        <div class="battle-row">
          <div class="battle-players">
            <span class="player-tag">${b.player1} <small style="opacity:0.7;">${p1ChoiceIcon}</small></span>
            <span class="vs-badge">VS</span>
            <span class="player-tag">${b.player2} <small style="opacity:0.7;">${p2ChoiceIcon}</small></span>
          </div>
          <div class="battle-outcome">
            <span class="outcome-badge ${badgeClass}">${badgeText}</span>
            <span class="coin-amount" style="color:${b.rpsCoinsDelta >= 0 ? 'var(--neon-green)' : 'var(--neon-crimson)'};font-size:0.85rem;">
              ${b.rpsCoinsDelta >= 0 ? '+' : ''}${b.rpsCoinsDelta} RPS
            </span>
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

  // ==========================================================================
  // PLAY ARENA EVENTS
  // ==========================================================================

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
    if (this.currentTournamentFilter === 'OPEN') {
      list = list.filter(t => !t.registered && t.status !== 'COMPLETED');
    } else if (this.currentTournamentFilter === 'LIVE') {
      list = list.filter(t => t.status === 'IN_PROGRESS');
    } else if (this.currentTournamentFilter === 'MY') {
      list = list.filter(t => t.registered);
    } else if (this.currentTournamentFilter === 'COMPLETED') {
      list = list.filter(t => t.status === 'COMPLETED');
    }

    if (list.length === 0) {
      container.innerHTML = `<div style="grid-column: 1/-1; text-align:center; padding: 2rem; color:var(--text-muted);">No tournaments matching filter.</div>`;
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
        const id = btn.getAttribute('data-tourn-id');
        const res = await serverApi.joinTournament(id);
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

    const list = await serverApi.fetchLeaderboard();
    tableBody.innerHTML = list.map((item) => {
      const isTop3 = item.rank <= 3;
      const rankBadges = { 1: '🥇 1ST', 2: '🥈 2ND', 3: '🥉 3RD' };
      const rankDisplay = isTop3 ? `<span class="rank-podium-badge rank-${item.rank}">${rankBadges[item.rank]}</span>` : `#${item.rank}`;

      return `
        <tr class="${isTop3 ? 'top-tier-row' : ''} ${item.isPlayer ? 'highlight-player-row' : ''}">
          <td style="font-family:var(--font-mono);font-weight:800;padding:0.75rem 0.6rem;">${rankDisplay}</td>
          <td style="padding:0.75rem 0.6rem;">
            <div style="display:flex;align-items:center;gap:0.6rem;">
              <span style="font-size:1.2rem;">${item.avatar}</span>
              <span style="font-family:var(--font-display);font-weight:800;color:#fff;">
                ${item.username} ${item.isPlayer ? '<span class="you-pill">YOU</span>' : ''}
              </span>
            </div>
          </td>
          <td style="font-family:var(--font-mono);font-weight:700;color:var(--neon-cyan);padding:0.75rem 0.6rem;">${item.elo} ELO</td>
          <td style="font-family:var(--font-mono);font-weight:700;color:var(--neon-green);padding:0.75rem 0.6rem;">${item.winRate}%</td>
          <td style="font-family:var(--font-mono);font-weight:700;color:var(--neon-amber);padding:0.75rem 0.6rem;">🔥 ${item.streak}</td>
          <td style="padding:0.75rem 0.6rem;"><span class="rank-badge-sm">${item.rankTier}</span></td>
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
      content.innerHTML = `<div style="text-align:center;padding:2rem;">Register for this tournament to generate your bracket!</div>`;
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
            ${b.round1.map((m, idx) => `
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
            ${b.round3.map((m, idx) => `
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
  // ACCOUNT CONTROL CENTER & MODAL DRAWERS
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
    // Menu Card Clicks -> Open Respective Drawers
    document.querySelectorAll('[data-account-drawer]').forEach(card => {
      card.addEventListener('click', () => {
        const drawerId = card.getAttribute('data-account-drawer');
        this.openAccountDrawer(drawerId);
      });
    });

    // Close Drawer Buttons
    document.querySelectorAll('.close-drawer-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.closeAccountDrawer();
      });
    });
  }

  openAccountDrawer(drawerId) {
    this.activeDrawer = drawerId;
    audio.play('UI_CLICK');

    const overlay = document.getElementById('drawer-overlay');
    if (overlay) overlay.classList.add('active');

    // Hide all drawers, show active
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
      case 'analytics':
        this._renderAnalyticsDrawer(p);
        break;
      case 'history':
        this.renderRecentBattlesFeed('drawer-full-history-list');
        break;
      case 'ladder':
        this._renderLadderDrawer(p);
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
        // Guide is static HTML in drawer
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
          alert('Call-sign updated successfully!');
        }
      };
    }
  }

  _renderAnalyticsDrawer(p) {
    const total = p.wins + p.losses + p.draws;
    const wr = total > 0 ? Math.round((p.wins / total) * 100) : 0;

    const wrEl = document.getElementById('analytics-winrate-num');
    const totalEl = document.getElementById('analytics-total-matches');
    const winsEl = document.getElementById('analytics-wins-num');
    const lossesEl = document.getElementById('analytics-losses-num');
    const drawsEl = document.getElementById('analytics-draws-num');
    const streakEl = document.getElementById('analytics-current-streak');
    const bestStreakEl = document.getElementById('analytics-best-streak');

    if (wrEl) wrEl.textContent = `${wr}%`;
    if (totalEl) totalEl.textContent = total;
    if (winsEl) winsEl.textContent = p.wins;
    if (lossesEl) lossesEl.textContent = p.losses;
    if (drawsEl) drawsEl.textContent = p.draws;
    if (streakEl) streakEl.textContent = p.currentStreak;
    if (bestStreakEl) bestStreakEl.textContent = p.bestStreak;

    // Move usage distribution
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
  }

  _renderLadderDrawer(p) {
    const listContainer = document.getElementById('ladder-tiers-list');
    if (!listContainer) return;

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

      dailyBonusBtn.onclick = () => {
        const res = store.claimDailyBonus();
        if (res.success) {
          audio.play('VICTORY');
          vfx.spawnVictoryConfetti();
          this._renderCoinsDrawer(store.getState().player, store.getState());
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
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-ach-id');
        const res = store.claimAchievement(id);
        if (res.success) {
          audio.play('VICTORY');
          vfx.spawnVictoryConfetti();
          this._renderAchievementsDrawer(store.getState());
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
        if (confirm('Reset all competitive progress, ELO rating, and restore initial player data?')) {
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
      if (this.activeDrawer === 'coins') {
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
}

export const ui = new UIController();
