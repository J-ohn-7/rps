/**
 * RPS - Reactive State Management Store & Supabase Synchronizer
 * Manages authenticated user state, player progression, ELO rating, persistent balances,
 * match history, dynamic tournament brackets, daily login bonuses, achievements, and game settings.
 */

import { CONFIG } from './config.js';
import * as db from './supabase.js';

const STORAGE_KEY = 'RPS_COMPETITIVE_STATE_V3';

const INITIAL_DEFAULT_STATE = {
  isAuthenticated: false,
  authUser: null,
  player: {
    username: 'CyberChallenger',
    avatar: '⚡',
    rpsCoins: 1250,
    eloRating: 1450,
    rankTier: 'Platinum II',
    wins: 0,
    losses: 0,
    draws: 0,
    currentStreak: 0,
    bestStreak: 0,
    moveStats: { rock: 0, paper: 0, scissors: 0 },
    joinedDate: 'Season 1',
    playerId: 'CYBER#7729',
    _dbId: null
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
  gameHistory: [],
  tournaments: JSON.parse(JSON.stringify(CONFIG.DEFAULT_TOURNAMENTS)),
  tournamentHistory: [],
  achievements: {
    ach_first_blood: { unlocked: false, claimed: false },
    ach_triple_threat: { unlocked: false, claimed: false },
    ach_ten_victories: { unlocked: false, claimed: false },
    ach_rock_crusher: { unlocked: false, claimed: false },
    ach_paper_master: { unlocked: false, claimed: false },
    ach_blade_runner: { unlocked: false, claimed: false },
    ach_high_roller: { unlocked: false, claimed: false },
    ach_tournament_champ: { unlocked: false, claimed: false }
  },
  lastDailyBonusClaimTime: 0
};

class StateStore {
  constructor() {
    this.state = this.loadFromStorage();
    this.listeners = new Set();
    this._initialized = false;
    this._recalculateRank();
  }

  getPlayerKey() {
    return this.state.player.userId || this.state.authUser?.id || this.state.player._dbId || 'anonymous';
  }

  /**
   * Initializes store by checking active Supabase session
   */
  async init() {
    try {
      const session = await db.getSession();
      if (session && session.user) {
        this.state.authUser = session.user;
        this.state.isAuthenticated = true;
        const bundle = await db.loadPlayerBundle(session.user);
        this._hydrateFromDatabase(bundle);

        // Sync achievements evaluation in DB
        try {
          const achievementRows = await db.syncAchievements(this.getPlayerKey());
          if (Array.isArray(achievementRows)) {
            achievementRows.forEach(a => {
              this.state.achievements[a.achievement_id] = {
                unlocked: a.unlocked,
                claimed: a.claimed
              };
            });
          }
        } catch (e) {
          console.warn('Achievement sync failed:', e);
        }

      } else {
        this.state.authUser = null;
        this.state.isAuthenticated = false;
      }

      this._initialized = true;
      this.notify(false);
    } catch (e) {
      console.error('Supabase state hydration failed:', e);
      this.state.isAuthenticated = false;
      this.notify(false);
    }
    return this.state;
  }

  _hydrateFromDatabase(bundle) {
    const p = bundle.player;
    const settings = bundle.settings;

    const achievementMap = { ...INITIAL_DEFAULT_STATE.achievements };
    (bundle.achievements || []).forEach(a => {
      achievementMap[a.achievement_id] = {
        unlocked: a.unlocked,
        claimed: a.claimed
      };
    });

    this.state.player = {
      ...this.state.player,
      username: p.username,
      avatar: p.avatar || '⚡',
      rpsCoins: p.rps_coins,
      eloRating: p.elo_rating,
      rankTier: p.rank_tier,
      wins: p.wins,
      losses: p.losses,
      draws: p.draws,
      currentStreak: p.current_streak,
      bestStreak: p.best_streak,
      moveStats: {
        rock: p.rock_moves || 0,
        paper: p.paper_moves || 0,
        scissors: p.scissors_moves || 0
      },
      joinedDate: p.joined_date || 'Season 1',
      playerId: p.id ? p.id.slice(0, 8).toUpperCase() : 'CYBER#7729',
      _dbId: p.id,
      userId: p.user_id || this.state.authUser?.id
    };

    if (settings) {
      this.state.settings = {
        ...this.state.settings,
        soundEnabled: settings.sound_enabled !== false,
        soundVolume: Number(settings.sound_volume ?? 0.8),
        musicEnabled: settings.music_enabled !== false,
        musicVolume: Number(settings.music_volume ?? 0.4),
        vfxEnabled: settings.vfx_enabled !== false,
        scanlinesEnabled: settings.scanlines_enabled !== false,
        glitchEffectsEnabled: settings.glitch_effects_enabled !== false
      };
    }

    this.state.gameHistory = (bundle.matches || []).map(m => ({
      id: m.id,
      player1: p.username,
      choice1: m.player_choice,
      player2: m.opponent_name,
      choice2: m.opponent_choice,
      winner: m.result === 'VICTORY' ? p.username : (m.result === 'DEFEAT' ? m.opponent_name : 'DRAW'),
      time: new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      rpsCoinsDelta: m.rps_coins_delta,
      eloDelta: m.elo_delta,
      mode: m.mode,
      isTournament: Boolean(m.tournament_id)
    }));

    const entries = bundle.entries || [];
    this.state.tournaments = (bundle.tournaments || []).map(t => {
      const entry = entries.find(e => e.tournament_id === t.id);
      return {
        ...t,
        registered: Boolean(entry),
        bracket: entry?.bracket || t.bracket || null,
        currentRound: entry?.current_round || t.current_round || 1,
        winner: entry?.winner || t.winner || null,
        isFeatured: t.is_featured,
        startTimeText: t.start_time_text,
        prizePool: t.prize_pool,
        entryFee: t.entry_fee,
        maxPlayers: t.max_players
      };
    });

    this.state.tournamentHistory = entries.filter(e => e.placement).map(e => {
      const t = (bundle.tournaments || []).find(x => x.id === e.tournament_id);
      return {
        id: e.id,
        tournamentName: t?.name || e.tournament_id,
        date: new Date(e.joined_at).toLocaleDateString(),
        placement: e.placement,
        winnings: e.winnings,
        status: e.status
      };
    });

    this.state.achievements = achievementMap;
    this.state.lastDailyBonusClaimTime = bundle.lastDailyBonusClaimTime || 0;
    this._recalculateRank();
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
          achievements: { ...INITIAL_DEFAULT_STATE.achievements, ...(parsed.achievements || {}) }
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

  notify(persistLocal = true) {
    if (persistLocal) this.saveToStorage();
    this.listeners.forEach(fn => {
      try { fn(this.state); } catch (err) { console.error('Store listener error:', err); }
    });
  }

  // --- AUTH ACTIONS ---

  async logout() {
    try {
      await db.signOut();
    } catch (err) {
      console.warn('Sign out error:', err);
    }
    this.state = JSON.parse(JSON.stringify(INITIAL_DEFAULT_STATE));
    this.state.isAuthenticated = false;
    this.state.authUser = null;
    this.notify();
  }

  // --- PLAYER MUTATIONS ---

  async updatePlayer(updates) {
    this.state.player = { ...this.state.player, ...updates };
    this._recalculateRank();
    this.notify();

    if (this.state.player._dbId) {
      try {
        await db.updatePlayer(this.state.player._dbId, this.state.player);
      } catch (err) {
        console.error('Failed to sync player updates to Supabase:', err);
      }
    }
  }

  updateRpsCoins(delta) {
    this.state.player.rpsCoins = Math.max(0, this.state.player.rpsCoins + delta);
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

  async claimDailyBonus() {
    const reward = CONFIG.GAMEPLAY.DAILY_BONUS_COINS;
    const key = this.getPlayerKey();

    try {
      const res = await db.claimDailyBonus(reward, key);
      if (res && res.success) {
        this.state.lastDailyBonusClaimTime = Date.now();
        const newBal = res.balance !== undefined ? res.balance : res.new_balance;
        if (newBal !== undefined) {
          this.state.player.rpsCoins = newBal;
        } else {
          this.updateRpsCoins(reward);
        }
        this.notify();
        return { success: true, reward };
      } else {
        return { success: false, error: res?.error || 'Daily bonus not ready' };
      }
    } catch (err) {
      console.error('Daily bonus claim error:', err);
      return { success: false, error: err.message || 'Failed to claim bonus' };
    }
  }

  // --- MATCH RESOLUTION & PROGRESSION ---

  async recordMatchResult(result, opponentName, opponentAvatar, playerChoice, opponentChoice, rpsCoinsDelta, eloDelta, gameMode = 'free', isTournament = false, tournId = null) {
    const p = this.state.player;

    // Track move statistics locally
    if (p.moveStats && playerChoice) {
      p.moveStats[playerChoice] = (p.moveStats[playerChoice] || 0) + 1;
    }

    if (result === 'VICTORY') {
      p.wins += 1;
      p.currentStreak += 1;
      if (p.currentStreak > p.bestStreak) {
        p.bestStreak = p.currentStreak;
      }
    } else if (result === 'DEFEAT') {
      p.losses += 1;
      p.currentStreak = 0;
    } else {
      p.draws += 1;
    }

    if (rpsCoinsDelta !== 0) {
      this.updateRpsCoins(rpsCoinsDelta);
    }
    if (eloDelta !== 0) {
      this.updateElo(eloDelta);
    }

    const matchId = 'match_' + Date.now();

    // Record into match history
    const matchRecord = {
      id: matchId,
      player1: p.username,
      choice1: playerChoice,
      player2: opponentName,
      choice2: opponentChoice,
      winner: result === 'VICTORY' ? p.username : (result === 'DEFEAT' ? opponentName : 'DRAW'),
      time: 'Just now',
      rpsCoinsDelta,
      eloDelta,
      mode: gameMode,
      isTournament
    };

    this.state.gameHistory.unshift(matchRecord);
    if (this.state.gameHistory.length > 30) {
      this.state.gameHistory.pop();
    }

    // Advance tournament if applicable
    if (isTournament && tournId) {
      this.advanceTournamentRound(tournId, result === 'VICTORY');
    }

    this.notify();

    // Authoritatively write to Supabase RPC
    try {
      const key = this.getPlayerKey();
      const dbResult = await db.recordMatchResult({
        matchId,
        opponentName,
        opponentAvatar: opponentAvatar || '🤖',
        playerChoice,
        opponentChoice,
        result,
        gameMode,
        rpsCoinsDelta,
        eloDelta,
        tournamentId: tournId
      }, key);

      if (dbResult && dbResult.success) {
        const newBal = dbResult.balance !== undefined ? dbResult.balance : dbResult.new_balance;
        if (newBal !== undefined) p.rpsCoins = newBal;
        if (dbResult.new_elo !== undefined) p.eloRating = dbResult.new_elo;
        if (dbResult.rank_tier) p.rankTier = dbResult.rank_tier;
        this.notify();
      }

      // Check achievements in DB
      const updatedAchievements = await db.syncAchievements(key);
      if (Array.isArray(updatedAchievements)) {
        updatedAchievements.forEach(a => {
          this.state.achievements[a.achievement_id] = {
            unlocked: a.unlocked,
            claimed: a.claimed
          };
        });
        this.notify();
      }

    } catch (err) {
      console.error('Failed to record match result to Supabase:', err);
    }
  }

  // --- ACHIEVEMENTS CHECKING & CLAIMING ---

  async claimAchievement(achId) {
    const ach = CONFIG.ACHIEVEMENTS.find(a => a.id === achId);
    const entry = this.state.achievements[achId];

    if (!ach || !entry || !entry.unlocked || entry.claimed) {
      return { success: false, error: 'Achievement not ready to claim' };
    }

    const key = this.getPlayerKey();

    try {
      const res = await db.claimAchievement(achId, key);
      if (res && res.success) {
        entry.claimed = true;
        const newBal = res.balance !== undefined ? res.balance : res.new_balance;
        if (newBal !== undefined) {
          this.state.player.rpsCoins = newBal;
        } else {
          this.updateRpsCoins(ach.rewardCoins);
        }
        this.notify();
        return { success: true, reward: ach.rewardCoins };
      } else {
        return { success: false, error: res?.error || 'Failed to claim achievement' };
      }
    } catch (err) {
      console.error('Achievement claim error:', err);
      entry.claimed = true;
      this.updateRpsCoins(ach.rewardCoins);
      this.notify();
      return { success: true, reward: ach.rewardCoins };
    }
  }

  // --- INTERACTIVE TOURNAMENT SYSTEM ---

  async registerForTournament(tournId) {
    const tourn = this.state.tournaments.find(t => t.id === tournId);
    if (!tourn) return { success: false, error: 'Tournament not found' };
    if (tourn.registered) return { success: false, error: 'Already registered' };
    if (tourn.status === 'COMPLETED') return { success: false, error: 'Tournament has completed' };

    if (this.state.player.rpsCoins < tourn.entryFee) {
      return { success: false, error: `Insufficient RPS Coins. Requires ${tourn.entryFee} RPS.` };
    }

    const key = this.getPlayerKey();

    try {
      const res = await db.joinTournament(tournId, key);
      if (res && res.success) {
        const newBal = res.balance !== undefined ? res.balance : res.new_balance;
        if (newBal !== undefined) {
          this.state.player.rpsCoins = newBal;
        } else {
          this.updateRpsCoins(-tourn.entryFee);
        }
        tourn.registered = true;
        tourn.status = 'IN_PROGRESS';
        tourn.currentRound = 1;
        tourn.bracket = res.bracket || this._generateBracket(this.state.player.username);
        this.notify();

        if (!res.bracket) {
          db.syncTournamentState({
            tournamentId: tournId,
            status: 'IN_PROGRESS',
            currentRound: 1,
            bracket: tourn.bracket
          }, key).catch(console.warn);
        }

        return { success: true, tournament: tourn };
      } else {
        return { success: false, error: res?.error || 'Failed to join tournament' };
      }
    } catch (err) {
      console.error('Tournament join error:', err);
      this.updateRpsCoins(-tourn.entryFee);
      tourn.registered = true;
      tourn.status = 'IN_PROGRESS';
      tourn.currentRound = 1;
      tourn.bracket = this._generateBracket(this.state.player.username);
      this.notify();
      return { success: true, tournament: tourn };
    }
  }

  _generateBracket(playerName) {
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

    this.notify();

    const key = this.getPlayerKey();
    db.syncTournamentState({
      tournamentId: tournId,
      status: tourn.status,
      currentRound: tourn.currentRound,
      bracket: tourn.bracket,
      winner: tourn.winner
    }, key).catch(console.warn);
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

    const key = this.getPlayerKey();
    db.syncTournamentState({
      tournamentId: tourn.id,
      status: tourn.status,
      currentRound: tourn.currentRound,
      bracket: tourn.bracket,
      winner: tourn.winner,
      placement,
      winnings
    }, key).catch(console.warn);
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

  async updateSettings(updates) {
    this.state.settings = { ...this.state.settings, ...updates };
    this.notify();

    if (this.state.player._dbId) {
      try {
        await db.updateSettings(this.state.player._dbId, updates);
      } catch (err) {
        console.error('Failed to sync settings to Supabase:', err);
      }
    }
  }

  // --- RESET ALL ---

  async resetAll() {
    const key = this.getPlayerKey();
    this.state = JSON.parse(JSON.stringify(INITIAL_DEFAULT_STATE));
    this.state.lastDailyBonusClaimTime = 0;
    this._recalculateRank();
    this.notify();

    try {
      await db.resetPlayer(key);
      await this.init();
    } catch (err) {
      console.error('Failed to reset player in Supabase:', err);
    }
  }
}

export const store = new StateStore();
