/**
 * RPS - Core Game Controller & Match State Machine
 * Orchestrates Mode Selection -> Matchmaking Queue -> 10s Selection Countdown -> Choice Lock -> Clash -> Result.
 * Uses battleEngine for tactical bot opponent moves and stores results in Supabase.
 */

import { CONFIG } from './config.js';
import { store } from './state.js';
import { audio } from './audio.js';
import { vfx } from './vfx.js';
import { battleEngine } from './battleEngine.js';

class GameController {
  constructor() {
    this.currentMatchId = null;
    this.opponent = null;
    this.playerChoice = null;
    this.isLockedIn = false;
    this.countdownTimer = null;
    this.timeLeft = 10;
    this.isResolving = false;
    this.gameMode = 'free'; // 'free' | 'coins' | 'tournament'
    this.tournamentId = null;
  }

  /**
   * Initializes the Play view to Mode Selection screen
   */
  showModeSelect() {
    this.resetState();
    const modeSelectScreen = document.getElementById('play-mode-select-screen');
    const matchScreen = document.getElementById('game-matchmaking-screen');
    const arenaScreen = document.getElementById('game-arena-screen');

    if (modeSelectScreen) modeSelectScreen.style.display = 'flex';
    if (matchScreen) matchScreen.classList.remove('active');
    if (arenaScreen) arenaScreen.style.display = 'none';
  }

  /**
   * Starts Free Play Mode (0 Coins, ELO Rating active)
   */
  startFreePlay() {
    this.gameMode = 'free';
    this.tournamentId = null;
    audio.play('UI_CLICK');
    this.startMatchmaking();
  }

  /**
   * Starts RPS Coins Stakes Match (50 RPS Entry)
   */
  startCoinMatch() {
    const p = store.getState().player;
    if (p.rpsCoins < CONFIG.GAME_MODES.COINS.entryFee) {
      alert(`Insufficient RPS Coins. A Coin Duel requires ${CONFIG.GAME_MODES.COINS.entryFee} RPS Coins.`);
      return;
    }

    this.gameMode = 'coins';
    this.tournamentId = null;
    audio.play('UI_CLICK');
    this.startMatchmaking();
  }

  /**
   * Starts a Specific Tournament Match
   */
  startTournamentMatch(tournId, opponentName, roundNumber) {
    this.gameMode = 'tournament';
    this.tournamentId = tournId;
    audio.play('UI_CLICK');

    this._toggleView('matchmaking');
    const roundTitles = { 1: 'QUARTERFINALS', 2: 'SEMIFINALS', 3: 'GRAND FINALS' };
    const roundTitle = roundTitles[roundNumber] || `ROUND ${roundNumber}`;
    this._setMatchmakingStatus(`TOURNAMENT: ${roundTitle}`, `Loading match against ${opponentName}...`);

    battleEngine.findMatch(store.getState().player, 'tournament', opponentName, tournId)
      .then(matchData => this._handleMatchFound(matchData))
      .catch(err => console.error('Tournament match start error:', err));
  }

  /**
   * Begins Matchmaking Queue
   */
  async startMatchmaking() {
    this.resetState();
    this._toggleView('matchmaking');

    const modeTitles = {
      free: { title: 'FREE PLAY: MATCHMAKING', desc: 'Finding a competitive challenger in your rank tier...' },
      coins: { title: 'COIN DUEL: MATCHMAKING', desc: 'Stakes: 50 RPS Coins • Winner takes 100 RPS Coins' },
      tournament: { title: 'TOURNAMENT MATCHMAKING', desc: 'Loading bracket match session...' }
    };

    const info = modeTitles[this.gameMode] || modeTitles.free;
    this._setMatchmakingStatus(info.title, info.desc);

    try {
      const matchData = await battleEngine.findMatch(store.getState().player, this.gameMode);
      this._handleMatchFound(matchData);
    } catch (err) {
      console.error('Matchmaking error:', err);
    }
  }

  _handleMatchFound(matchData) {
    this.currentMatchId = matchData.matchId;
    this.opponent = matchData.opponent;

    audio.play('MATCH_FOUND');
    vfx.triggerGlitch('.match-status-title', 400);

    setTimeout(() => {
      this.enterArena();
    }, 550);
  }

  _setMatchmakingStatus(title, status) {
    const titleEl = document.querySelector('.match-status-title');
    const statusEl = document.querySelector('.matchmaking-status');
    if (titleEl) {
      titleEl.textContent = title;
      titleEl.setAttribute('data-text', title);
    }
    if (statusEl) statusEl.textContent = status;
  }

  /**
   * Enters the Battle Arena
   */
  enterArena() {
    this._toggleView('arena');
    this._renderOpponentInfo();
    this._resetChoiceCards();
    this.startCountdown();
  }

  /**
   * Starts 10-Second Selection Countdown
   */
  startCountdown() {
    this.timeLeft = CONFIG.GAMEPLAY.COUNTDOWN_SECONDS;
    this._updateCountdownDisplay(this.timeLeft);

    if (this.countdownTimer) clearInterval(this.countdownTimer);

    this.countdownTimer = setInterval(() => {
      this.timeLeft -= 1;
      this._updateCountdownDisplay(this.timeLeft);

      if (this.timeLeft <= 3 && this.timeLeft > 0) {
        audio.play('COUNTDOWN_URGENT');
      } else if (this.timeLeft > 0) {
        audio.play('COUNTDOWN_TICK');
      }

      if (this.timeLeft <= 0) {
        clearInterval(this.countdownTimer);
        this._handleCountdownTimeout();
      }
    }, 1000);
  }

  _updateCountdownDisplay(seconds) {
    const numEl = document.getElementById('countdown-num');
    const barEl = document.getElementById('countdown-circle-bar');
    
    if (numEl) {
      numEl.textContent = seconds;
      if (seconds <= 3) {
        numEl.classList.add('urgent');
      } else {
        numEl.classList.remove('urgent');
      }
    }

    if (barEl) {
      const offset = 160 - (seconds / CONFIG.GAMEPLAY.COUNTDOWN_SECONDS) * 160;
      barEl.style.strokeDashoffset = offset;

      if (seconds <= 3) {
        barEl.classList.add('urgent');
      } else {
        barEl.classList.remove('urgent');
      }
    }
  }

  _handleCountdownTimeout() {
    if (!this.isLockedIn) {
      const choices = ['rock', 'paper', 'scissors'];
      const autoChoice = choices[Math.floor(Math.random() * choices.length)];
      this.selectChoice(autoChoice);
    }
  }

  /**
   * Player selects Rock, Paper, or Scissors
   */
  async selectChoice(choice) {
    if (this.isLockedIn || this.isResolving) return;

    this.isLockedIn = true;
    this.playerChoice = choice;
    clearInterval(this.countdownTimer);

    audio.play('SELECTION');
    vfx.triggerGlitch('.match-phase-badge', 300);

    // Lock visual card
    this._applyLockedVisuals(choice);

    // Show waiting banner
    const waitBanner = document.getElementById('waiting-opponent-banner');
    if (waitBanner) waitBanner.classList.add('active');

    try {
      this.isResolving = true;
      const serverResult = await battleEngine.submitChoice(this.currentMatchId, choice);
      
      // Trigger clash sequence
      setTimeout(() => {
        this.triggerClashSequence(serverResult);
      }, 400);

    } catch (err) {
      console.error('Resolution error:', err);
    }
  }

  _applyLockedVisuals(selectedChoice) {
    const cards = document.querySelectorAll('.choice-card');
    cards.forEach(card => {
      const choice = card.getAttribute('data-choice');
      if (choice === selectedChoice) {
        card.classList.add('locked');
        const badge = document.createElement('div');
        badge.className = 'locked-badge';
        badge.innerHTML = '✓ LOCKED';
        card.appendChild(badge);
      } else {
        card.classList.add('disabled-choice');
      }
    });
  }

  /**
   * Dramatic Clash Animation
   */
  triggerClashSequence(serverResult) {
    const selectionArea = document.getElementById('choice-selection-area');
    const clashStage = document.getElementById('battle-clash-stage');
    const waitBanner = document.getElementById('waiting-opponent-banner');
    
    if (selectionArea) selectionArea.style.display = 'none';
    if (waitBanner) waitBanner.classList.remove('active');
    if (clashStage) clashStage.classList.add('active');

    this._setClashFighterIcon('player-clash-icon', serverResult.playerChoice);
    this._setClashFighterIcon('opponent-clash-icon', serverResult.opponentChoice);

    const playerNode = document.getElementById('clash-fighter-player');
    const opponentNode = document.getElementById('clash-fighter-opponent');

    if (playerNode && opponentNode) {
      playerNode.classList.add('clash-charge-left');
      opponentNode.classList.add('clash-charge-right');
    }

    setTimeout(() => {
      audio.play('CLASH_IMPACT');
      vfx.flash('rgba(0, 240, 255, 0.35)', 120);
      
      const clashBox = clashStage.getBoundingClientRect();
      vfx.spawnClashSparks(clashBox.left + clashBox.width / 2, clashBox.top + clashBox.height / 2);
      vfx.triggerGlitch('.clash-vs-text', 450);

      setTimeout(() => {
        this.showResult(serverResult);
      }, 900);

    }, 650);
  }

  _setClashFighterIcon(elementId, choice) {
    const el = document.getElementById(elementId);
    if (!el) return;

    const icons = {
      rock: `<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>`,
      paper: `<svg viewBox="0 0 24 24"><path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>`,
      scissors: `<svg viewBox="0 0 24 24"><path d="M9.64 7.64c.23-.5.36-1.05.36-1.64 0-2.21-1.79-4-4-4S2 3.79 2 6s1.79 4 4 4c.59 0 1.14-.13 1.64-.36L10 12l-2.36 2.36C7.14 14.13 6.59 14 6 14c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4c0-.59-.13-1.14-.36-1.64L12 14l7 7h3v-1L9.64 7.64zM6 8c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm0 12c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm6-7.5c-.28 0-.5-.22-.5-.5s.22-.5.5-.5.5.22.5.5-.22.5-.5.5zM19 3l-6 6 2 2 7-7V3h-3z"/></svg>`
    };

    el.innerHTML = icons[choice] || '';
  }

  /**
   * Displays Final Outcome & Updates State via Supabase
   */
  showResult(serverResult) {
    const clashStage = document.getElementById('battle-clash-stage');
    const resultSeq = document.getElementById('result-sequence-container');

    if (clashStage) clashStage.classList.remove('active');
    if (resultSeq) resultSeq.classList.add('active');

    const headlineEl = document.getElementById('result-headline');
    const expEl = document.getElementById('result-explanation');
    const rpsDeltaEl = document.getElementById('reward-rps-delta');
    const eloDeltaEl = document.getElementById('reward-elo-delta');
    const rematchBtn = document.getElementById('rematch-btn');

    if (headlineEl) {
      headlineEl.textContent = serverResult.result;
      headlineEl.className = 'result-headline ' + serverResult.result.toLowerCase();
    }

    if (expEl) expEl.textContent = serverResult.explanation;

    if (rpsDeltaEl) {
      const delta = serverResult.rpsCoinsDelta;
      if (this.gameMode === 'free') {
        rpsDeltaEl.textContent = 'FREE (0 RPS)';
        rpsDeltaEl.className = 'reward-item-val cyan';
      } else {
        rpsDeltaEl.textContent = (delta >= 0 ? '+' : '') + delta + ' RPS';
        rpsDeltaEl.className = 'reward-item-val ' + (delta > 0 ? 'green' : (delta < 0 ? 'crimson' : 'amber'));
      }
    }

    if (eloDeltaEl) {
      const eloD = serverResult.result === 'VICTORY' ? `+${CONFIG.GAMEPLAY.WIN_ELO_DELTA}` : (serverResult.result === 'DEFEAT' ? `-${CONFIG.GAMEPLAY.LOSS_ELO_DELTA}` : '+0');
      eloDeltaEl.textContent = `${eloD} ELO`;
      eloDeltaEl.className = 'reward-item-val ' + (serverResult.result === 'VICTORY' ? 'cyan' : (serverResult.result === 'DEFEAT' ? 'crimson' : 'amber'));
    }

    if (rematchBtn) {
      if (this.gameMode === 'tournament') {
        rematchBtn.textContent = '🏆 VIEW BRACKET';
      } else {
        rematchBtn.textContent = '⚔️ REMATCH [SPACE]';
      }
    }

    // Audio & Particles based on outcome
    if (serverResult.result === 'VICTORY') {
      audio.play('VICTORY');
      vfx.spawnVictoryConfetti();
    } else if (serverResult.result === 'DEFEAT') {
      audio.play('DEFEAT');
      vfx.spawnDefeatEmbers();
    } else {
      audio.play('SELECTION');
    }

    // Record Match Result into Store and Supabase
    store.recordMatchResult(
      serverResult.result,
      this.opponent.name,
      this.opponent.avatar || '🤖',
      serverResult.playerChoice,
      serverResult.opponentChoice,
      serverResult.rpsCoinsDelta,
      serverResult.eloDelta,
      this.gameMode,
      this.gameMode === 'tournament',
      this.tournamentId
    );
  }

  /**
   * Rematch Action (Continues in same mode)
   */
  rematch() {
    audio.play('UI_CLICK');
    if (this.gameMode === 'tournament') {
      window.dispatchEvent(new CustomEvent('rps:navigate', { detail: { page: 'tournaments' } }));
    } else {
      this.startMatchmaking();
    }
  }

  _renderOpponentInfo() {
    if (!this.opponent) return;
    const nameEl = document.getElementById('arena-opponent-name');
    const avatarEl = document.getElementById('arena-opponent-avatar');
    const metaEl = document.getElementById('arena-opponent-meta');

    if (nameEl) nameEl.textContent = this.opponent.name;
    if (avatarEl) avatarEl.textContent = this.opponent.avatar;
    if (metaEl) {
      metaEl.innerHTML = `
        <span class="streak-tag">🔥 ${this.opponent.streak} STREAK</span>
        <span class="rank-badge-sm">${this.opponent.rank}</span>
      `;
    }

    const playerNameEl = document.getElementById('arena-player-name');
    const playerAvatarEl = document.getElementById('arena-player-avatar');
    const playerMetaEl = document.getElementById('arena-player-meta');
    const p = store.getState().player;

    if (playerNameEl) playerNameEl.textContent = p.username;
    if (playerAvatarEl) playerAvatarEl.textContent = p.avatar;
    if (playerMetaEl) {
      playerMetaEl.innerHTML = `
        <span class="streak-tag">🔥 ${p.currentStreak} STREAK</span>
        <span class="rank-badge-sm">${p.rankTier}</span>
      `;
    }
  }

  _resetChoiceCards() {
    const selectionArea = document.getElementById('choice-selection-area');
    const clashStage = document.getElementById('battle-clash-stage');
    const resultSeq = document.getElementById('result-sequence-container');
    const waitBanner = document.getElementById('waiting-opponent-banner');

    if (selectionArea) selectionArea.style.display = 'flex';
    if (clashStage) clashStage.classList.remove('active');
    if (resultSeq) resultSeq.classList.remove('active');
    if (waitBanner) waitBanner.classList.remove('active');

    const cards = document.querySelectorAll('.choice-card');
    cards.forEach(card => {
      card.classList.remove('locked', 'disabled-choice');
      const badge = card.querySelector('.locked-badge');
      if (badge) badge.remove();
    });

    const playerNode = document.getElementById('clash-fighter-player');
    const opponentNode = document.getElementById('clash-fighter-opponent');
    if (playerNode) playerNode.classList.remove('clash-charge-left');
    if (opponentNode) opponentNode.classList.remove('clash-charge-right');

    this.isLockedIn = false;
    this.isResolving = false;
    this.playerChoice = null;
  }

  _toggleView(viewName) {
    const modeSelectScreen = document.getElementById('play-mode-select-screen');
    const matchView = document.getElementById('game-matchmaking-screen');
    const arenaView = document.getElementById('game-arena-screen');

    if (modeSelectScreen) modeSelectScreen.style.display = 'none';

    if (viewName === 'matchmaking') {
      if (matchView) matchView.classList.add('active');
      if (arenaView) arenaView.style.display = 'none';
    } else if (viewName === 'arena') {
      if (matchView) matchView.classList.remove('active');
      if (arenaView) arenaView.style.display = 'flex';
    }
  }

  resetState() {
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    this.currentMatchId = null;
    this.opponent = null;
    this.playerChoice = null;
    this.isLockedIn = false;
    this.isResolving = false;
  }
}

export const game = new GameController();
