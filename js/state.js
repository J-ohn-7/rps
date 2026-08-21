/**
 * RPS - Reactive State Management Store
 * Manages player progression, ELO rating, persistent balances, match history,
 * dynamic tournament brackets, daily login bonuses, achievements, and game settings.
 */

import { CONFIG } from './config.js';

const STORAGE_KEY = 'RPS_COMPETITIVE_STATE_V3';

const INITIAL_DEFAULT_STATE = {
  player: {
    username: 'CyberChallenger',
    avatar: '⚡',
    rpsCoins: 1250,
    eloRating: 1450,
    rankTier: 'Platinum II',
    wins: 14,
    losses: 6,
    draws: 2,
    currentStreak: 3,
    bestStreak: 7,
    moveStats: { rock: 10, paper: 7, scissors: 5 },
    joinedDate: 'Season 1',
    playerId: 'CYBER#7729'
  },
  settings: {
    soundEnabled: true,
    soundVolume: 0.8,
    musicEnabled: true,
    musicVolume: 0.4,
    vfxEnabled: true,
    scanlinesEnabled: true,
    glitchEffectsEnabled: true
  },
  gameHistory: [
    { id: 'b_01', player1: 'CyberChallenger', choice1: 'rock', player2: 'NeonValkyrie', choice2: 'scissors', winner: 'CyberChallenger', time: '5m ago', rpsCoinsDelta: 100, eloDelta: 25 },
    { id: 'b_02', player1: 'ZeroLag', choice1: 'paper', player2: 'ShadowByte', choice2: 'rock', winner: 'ZeroLag', time: '12m ago', rpsCoinsDelta: 100, eloDelta: 25 },
    { id: 'b_03', player1: 'CyberSamurai', choice1: 'scissors', player2: 'KryptonX', choice2: 'paper', winner: 'CyberSamurai', time: '18m ago', rpsCoinsDelta: 100, eloDelta: 25 },
    { id: 'b_04', player1: 'GlitchReaper', choice1: 'rock', player2: 'CyberChallenger', choice2: 'scissors', winner: 'GlitchReaper', time: '30m ago', rpsCoinsDelta: -50, eloDelta: -15 }
  ],
  tournaments: JSON.parse(JSON.stringify(CONFIG.DEFAULT_TOURNAMENTS)),
  tournamentHistory: [
    {
      id: 'th_01',
      tournamentName: 'WEEKLY SHOWDOWN #12',
      date: 'Yesterday',
      placement: '1st Place 🏆',
      winnings: 1500,
      status: 'Claimed'
    }
  ],
  achievements: {
    ach_first_blood: { unlocked: true, claimed: true },
    ach_triple_threat: { unlocked: true, claimed: false },
    ach_ten_victories: { unlocked: true, claimed: false },
    ach_rock_crusher: { unlocked: true, claimed: false },
    ach_paper_master: { unlocked: false, claimed: false },
    ach_blade_runner: { unlocked: false, claimed: false },
    ach_high_roller: { unlocked: false, claimed: false },
    ach_tournament_champ: { unlocked: false, claimed: false }
  },
  dailyMissions: {
    dm_01: { progress: 1, completed: false, claimed: false },
    dm_02: { progress: 1, completed: false, claimed: false },
    dm_03: { progress: 2, completed: true, claimed: false }
  },
  lastDailyBonusClaimTime: 0 // 0 means player can claim immediately
};

class StateStore {
  constructor() {
    this.state = this.loadFromStorage();
    this.listeners = new Set();
    this._recalculateRank();
    this._checkAchievements();
  }

  loadFromStorage() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        return {
          ...INITIAL_DEFAULT_STATE,
          ...parsed,
          player: { ...INITIAL_DEFAULT_STATE.player, ...(parsed.player || {}) },
          settings: { ...INITIAL_DEFAULT_STATE.settings, ...(parsed.settings || {}) },
          achievements: { ...INITIAL_DEFAULT_STATE.achievements, ...(parsed.achievements || {}) },
          dailyMissions: { ...INITIAL_DEFAULT_STATE.dailyMissions, ...(parsed.dailyMissions || {}) }
        };
      }
    } catch (e) {
      console.warn('Could not load state from storage:', e);
    }
    return JSON.parse(JSON.stringify(INITIAL_DEFAULT_STATE));
  }

  saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.warn('Could not save state to storage:', e);
    }
  }

  getState() {
    return this.state;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    this.saveToStorage();
    this.listeners.forEach(fn => {
      try { fn(this.state); } catch (err) { console.error('Store listener error:', err); }
    });
  }

  // --- PLAYER MUTATIONS ---

  updatePlayer(updates) {
    this.state.player = { ...this.state.player, ...updates };
    this._recalculateRank();
    this._checkAchievements();
    this.notify();
  }

  updateRpsCoins(delta) {
    this.state.player.rpsCoins = Math.max(0, this.state.player.rpsCoins + delta);
    this._checkAchievements();
    this.notify();
  }

  updateElo(delta) {
    this.state.player.eloRating = Math.max(100, this.state.player.eloRating + delta);
    this._recalculateRank();
    this.notify();
  }

  _recalculateRank() {
    const elo = this.state.player.eloRating;
    const matchedRank = CONFIG.RANKS.slice().reverse().find(r => elo >= r.minElo) || CONFIG.RANKS[0];
    this.state.player.rankTier = matchedRank.name;
  }

  // --- DAILY BONUS CLAIM ---

  isDailyBonusReady() {
    const now = Date.now();
    const lastClaim = this.state.lastDailyBonusClaimTime || 0;
    return (now - lastClaim) >= CONFIG.GAMEPLAY.DAILY_BONUS_INTERVAL_MS;
  }

  getDailyBonusTimeRemaining() {
    const now = Date.now();
    const lastClaim = this.state.lastDailyBonusClaimTime || 0;
    const diff = (lastClaim + CONFIG.GAMEPLAY.DAILY_BONUS_INTERVAL_MS) - now;
    if (diff <= 0) return 0;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const secs = Math.floor((diff % (1000 * 60)) / 1000);
    return `${hours}h ${mins}m ${secs}s`;
  }

  claimDailyBonus() {
    if (!this.isDailyBonusReady()) {
      return { success: false, error: `Daily bonus ready in ${this.getDailyBonusTimeRemaining()}` };
    }

    const reward = CONFIG.GAMEPLAY.DAILY_BONUS_COINS;
    this.state.lastDailyBonusClaimTime = Date.now();
    this.updateRpsCoins(reward);

    return { success: true, reward };
  }

  // --- MATCH RESOLUTION & PROGRESSION ---

  recordMatchResult(result, opponentName, playerChoice, opponentChoice, rpsCoinsDelta, isTournament = false, tournId = null) {
    const p = this.state.player;

    // Track move statistics
    if (p.moveStats && playerChoice) {
      p.moveStats[playerChoice] = (p.moveStats[playerChoice] || 0) + 1;
    }

    let eloDelta = 0;
    if (result === 'VICTORY') {
      p.wins += 1;
      p.currentStreak += 1;
      if (p.currentStreak > p.bestStreak) {
        p.bestStreak = p.currentStreak;
      }
      eloDelta = CONFIG.GAMEPLAY.WIN_ELO_DELTA;
    } else if (result === 'DEFEAT') {
      p.losses += 1;
      p.currentStreak = 0;
      eloDelta = -CONFIG.GAMEPLAY.LOSS_PENALTY_RPS_COINS ? -CONFIG.GAMEPLAY.LOSS_ELO_DELTA : -15;
    } else {
      p.draws += 1;
      eloDelta = CONFIG.GAMEPLAY.DRAW_ELO_DELTA;
    }

    this.updateRpsCoins(rpsCoinsDelta);
    this.updateElo(eloDelta);

    // Record into match history
    const matchRecord = {
      id: 'b_' + Date.now(),
      player1: p.username,
      choice1: playerChoice,
      player2: opponentName,
      choice2: opponentChoice,
      winner: result === 'VICTORY' ? p.username : (result === 'DEFEAT' ? opponentName : 'DRAW'),
      time: 'Just now',
      rpsCoinsDelta,
      eloDelta,
      isTournament
    };

    this.state.gameHistory.unshift(matchRecord);
    if (this.state.gameHistory.length > 30) {
      this.state.gameHistory.pop();
    }

    // Update Daily Missions
    this._updateDailyMissionProgress('matches_played', 1);
    if (result === 'VICTORY' && (playerChoice === 'rock' || playerChoice === 'scissors')) {
      this._updateDailyMissionProgress('rock_scissors_wins', 1);
    }
    if (p.currentStreak >= 2) {
      this._updateDailyMissionProgress('streak', p.currentStreak);
    }

    // Check Achievements
    this._checkAchievements();

    // If tournament round, advance tournament
    if (isTournament && tournId) {
      this.advanceTournamentRound(tournId, result === 'VICTORY');
    }

    this.notify();
  }

  // --- DAILY MISSIONS PROGRESSION ---

  _updateDailyMissionProgress(type, amount) {
    CONFIG.DAILY_MISSIONS.forEach(dm => {
      if (dm.type === type) {
        const entry = this.state.dailyMissions[dm.id] || { progress: 0, completed: false, claimed: false };
        if (!entry.completed) {
          if (type === 'streak') {
            entry.progress = Math.max(entry.progress, amount);
          } else {
            entry.progress += amount;
          }
          if (entry.progress >= dm.target) {
            entry.progress = dm.target;
            entry.completed = true;
          }
          this.state.dailyMissions[dm.id] = entry;
        }
      }
    });
  }

  claimDailyMission(missionId) {
    const mission = CONFIG.DAILY_MISSIONS.find(m => m.id === missionId);
    const entry = this.state.dailyMissions[missionId];

    if (!mission || !entry || !entry.completed || entry.claimed) {
      return { success: false, error: 'Mission cannot be claimed' };
    }

    entry.claimed = true;
    this.updateRpsCoins(mission.rewardCoins);
    this.notify();

    return { success: true, reward: mission.rewardCoins };
  }

  // --- ACHIEVEMENTS CHECKING & CLAIMING ---

  _checkAchievements() {
    const p = this.state.player;
    CONFIG.ACHIEVEMENTS.forEach(ach => {
      let isUnlocked = false;
      switch (ach.conditionType) {
        case 'wins':
          isUnlocked = p.wins >= ach.target;
          break;
        case 'streak':
          isUnlocked = p.bestStreak >= ach.target;
          break;
        case 'rock_moves':
          isUnlocked = (p.moveStats?.rock || 0) >= ach.target;
          break;
        case 'paper_moves':
          isUnlocked = (p.moveStats?.paper || 0) >= ach.target;
          break;
        case 'scissors_moves':
          isUnlocked = (p.moveStats?.scissors || 0) >= ach.target;
          break;
        case 'coins':
          isUnlocked = p.rpsCoins >= ach.target;
          break;
        case 'tournament_win':
          isUnlocked = this.state.tournamentHistory.some(th => th.placement.includes('1st'));
          break;
      }

      if (isUnlocked) {
        if (!this.state.achievements[ach.id]) {
          this.state.achievements[ach.id] = { unlocked: true, claimed: false };
        } else {
          this.state.achievements[ach.id].unlocked = true;
        }
      }
    });
  }

  claimAchievement(achId) {
    const ach = CONFIG.ACHIEVEMENTS.find(a => a.id === achId);
    const entry = this.state.achievements[achId];

    if (!ach || !entry || !entry.unlocked || entry.claimed) {
      return { success: false, error: 'Achievement not ready to claim' };
    }

    entry.claimed = true;
    this.updateRpsCoins(ach.rewardCoins);
    this.notify();

    return { success: true, reward: ach.rewardCoins };
  }

  // --- INTERACTIVE TOURNAMENT SYSTEM ---

  registerForTournament(tournId) {
    const tourn = this.state.tournaments.find(t => t.id === tournId);
    if (!tourn) return { success: false, error: 'Tournament not found' };
    if (tourn.registered) return { success: false, error: 'Already registered' };
    if (tourn.status === 'COMPLETED') return { success: false, error: 'Tournament has completed' };

    if (this.state.player.rpsCoins < tourn.entryFee) {
      return { success: false, error: `Insufficient RPS Coins. Requires ${tourn.entryFee} RPS.` };
    }

    // Deduct entry fee
    this.updateRpsCoins(-tourn.entryFee);
    tourn.registered = true;
    tourn.status = 'IN_PROGRESS';
    tourn.currentRound = 1;

    // Generate simulated 8-Player Bracket with Player
    tourn.bracket = this._generateBracket(this.state.player.username);

    this.notify();
    return { success: true, tournament: tourn };
  }

  _generateBracket(playerName) {
    // Pick 7 distinct bots from roster
    const bots = CONFIG.BOT_PROFILES.slice(0, 7).sort(() => Math.random() - 0.5);

    return {
      round1: [
        { matchId: 'm1', p1: playerName, p2: bots[0].name, winner: null, status: 'READY' },
        { matchId: 'm2', p1: bots[1].name, p2: bots[2].name, winner: bots[1].name, status: 'COMPLETED' },
        { matchId: 'm3', p1: bots[3].name, p2: bots[4].name, winner: bots[3].name, status: 'COMPLETED' },
        { matchId: 'm4', p1: bots[5].name, p2: bots[6].name, winner: bots[5].name, status: 'COMPLETED' }
      ],
      round2: [
        { matchId: 'm5', p1: null, p2: bots[1].name, winner: null, status: 'PENDING' },
        { matchId: 'm6', p1: bots[3].name, p2: bots[5].name, winner: bots[3].name, status: 'COMPLETED' }
      ],
      round3: [
        { matchId: 'm7', p1: null, p2: bots[3].name, winner: null, status: 'PENDING' }
      ]
    };
  }

  advanceTournamentRound(tournId, playerWon) {
    const tourn = this.state.tournaments.find(t => t.id === tournId);
    if (!tourn || !tourn.bracket) return;

    const currentR = tourn.currentRound;

    if (currentR === 1) {
      const m1 = tourn.bracket.round1[0];
      m1.winner = playerWon ? this.state.player.username : m1.p2;
      m1.status = 'COMPLETED';

      if (playerWon) {
        tourn.currentRound = 2;
        tourn.bracket.round2[0].p1 = this.state.player.username;
        tourn.bracket.round2[0].status = 'READY';
      } else {
        tourn.status = 'COMPLETED';
        tourn.winner = m1.p2;
        this._recordTournamentEnd(tourn, 'Quarterfinals (Top 8)', 0);
      }
    } else if (currentR === 2) {
      const m5 = tourn.bracket.round2[0];
      m5.winner = playerWon ? this.state.player.username : m5.p2;
      m5.status = 'COMPLETED';

      if (playerWon) {
        tourn.currentRound = 3;
        tourn.bracket.round3[0].p1 = this.state.player.username;
        tourn.bracket.round3[0].status = 'READY';
      } else {
        tourn.status = 'COMPLETED';
        tourn.winner = m5.p2;
        this._recordTournamentEnd(tourn, 'Semifinals (Top 4)', Math.floor(tourn.prizePool * 0.2));
      }
    } else if (currentR === 3) {
      const m7 = tourn.bracket.round3[0];
      m7.winner = playerWon ? this.state.player.username : m7.p2;
      m7.status = 'COMPLETED';
      tourn.winner = m7.winner;
      tourn.status = 'COMPLETED';

      if (playerWon) {
        this._recordTournamentEnd(tourn, '1st Place Champion 🏆', tourn.prizePool);
      } else {
        this._recordTournamentEnd(tourn, 'Runner-Up (2nd Place) 🥈', Math.floor(tourn.prizePool * 0.35));
      }
    }

    this._checkAchievements();
    this.notify();
  }

  _recordTournamentEnd(tourn, placement, winnings) {
    this.state.tournamentHistory.unshift({
      id: 'th_' + Date.now(),
      tournamentName: tourn.name,
      date: 'Just now',
      placement,
      winnings,
      status: winnings > 0 ? 'Reward Ready' : 'Completed'
    });

    if (winnings > 0) {
      this.updateRpsCoins(winnings);
    }
  }

  getNextTournamentMatch(tournId) {
    const tourn = this.state.tournaments.find(t => t.id === tournId);
    if (!tourn || !tourn.bracket || tourn.status !== 'IN_PROGRESS') return null;

    const roundKey = `round${tourn.currentRound}`;
    const roundMatches = tourn.bracket[roundKey];
    if (!roundMatches) return null;

    const playerMatch = roundMatches.find(m => m.p1 === this.state.player.username && m.status === 'READY');
    return playerMatch ? { match: playerMatch, opponentName: playerMatch.p2, round: tourn.currentRound } : null;
  }

  // --- SETTINGS MUTATIONS ---

  updateSettings(updates) {
    this.state.settings = { ...this.state.settings, ...updates };
    this.notify();
  }

  // --- RESET ALL ---

  resetAll() {
    this.state = JSON.parse(JSON.stringify(INITIAL_DEFAULT_STATE));
    this.state.lastDailyBonusClaimTime = 0;
    this._recalculateRank();
    this.notify();
  }
}

export const store = new StateStore();
