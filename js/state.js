/**
 * RPS - Reactive State Management Store & Supabase Synchronizer
 * Manages authenticated user state, authoritative Supabase data hydration,
 * and client device preferences. Never persists authoritative game state in localStorage.
 */

import { CONFIG } from './config.js';
import * as db from './supabase.js';

const SETTINGS_STORAGE_KEY = 'RPS_CLIENT_PREFERENCES_V1';

const DEFAULT_SETTINGS = {
  soundEnabled: true,
  soundVolume: 0.8,
  musicEnabled: true,
  musicVolume: 0.4,
  vfxEnabled: true,
  scanlinesEnabled: true,
  glitchEffectsEnabled: true
};

class StateStore {
  constructor() {
    this.state = {
      isAuthenticated: false,
      authUser: null,
      player: null, // null when unauthenticated
      settings: this.loadClientSettings(),
      gameHistory: [],
      tournaments: [],
      tournamentHistory: [],
      achievements: {},
      lastDailyBonusClaimTime: 0
    };
    this.listeners = new Set();
    this._initialized = false;
  }

  getPlayerKey() {
    return this.state.player?.userId || this.state.authUser?.id || this.state.player?._dbId || null;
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
          const key = this.getPlayerKey();
          if (key) {
            const achievementRows = await db.syncAchievements(key);
            if (Array.isArray(achievementRows)) {
              achievementRows.forEach(a => {
                this.state.achievements[a.achievement_id] = {
                  unlocked: a.unlocked,
                  claimed: a.claimed
                };
              });
            }
          }
        } catch (e) {
          console.warn('Achievement sync failed:', e);
        }

      } else {
        this.state.authUser = null;
        this.state.isAuthenticated = false;
        this.state.player = null;
        this.state.gameHistory = [];
        this.state.tournaments = [];
        this.state.tournamentHistory = [];
        this.state.achievements = {};
      }

      this._initialized = true;
      this.notify();
    } catch (e) {
      console.error('Supabase state hydration failed:', e);
      this.state.isAuthenticated = false;
      this.state.player = null;
      this.notify();
    }
    return this.state;
  }

  _hydrateFromDatabase(bundle) {
    const p = bundle.player;
    const settings = bundle.settings;

    const achievementMap = {};
    CONFIG.ACHIEVEMENTS.forEach(ach => {
      achievementMap[ach.id] = { unlocked: false, claimed: false };
    });

    (bundle.achievements || []).forEach(a => {
      achievementMap[a.achievement_id] = {
        unlocked: a.unlocked,
        claimed: a.claimed
      };
    });

    this.state.player = {
      username: p.username,
      avatar: p.avatar || '⚡',
      rpsCoins: p.rps_coins ?? 1250,
      eloRating: p.elo_rating ?? 1450,
      rankTier: p.rank_tier || 'Platinum II',
      wins: p.wins ?? 0,
      losses: p.losses ?? 0,
      draws: p.draws ?? 0,
      currentStreak: p.current_streak ?? 0,
      bestStreak: p.best_streak ?? 0,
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
      this.saveClientSettings();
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
  }

  // --- CLIENT PREFERENCES (NON-AUTHORITATIVE) ---

  loadClientSettings() {
    try {
      const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (stored) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
      }
    } catch (e) {}
    return { ...DEFAULT_SETTINGS };
  }

  saveClientSettings() {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.state.settings));
    } catch (e) {}
  }

  getState() {
    return this.state;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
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
    this.state.isAuthenticated = false;
    this.state.authUser = null;
    this.state.player = null;
    this.state.gameHistory = [];
    this.state.tournaments = [];
    this.state.tournamentHistory = [];
    this.state.achievements = {};
    this.notify();
  }

  // --- USER-OWNED PROFILE MUTATIONS (SUBJECT TO RLS) ---

  async updateProfile({ username, avatar }) {
    if (!this.state.player || !this.state.player._dbId) {
      throw new Error('Not authenticated');
    }

    if (username) this.state.player.username = username.trim();
    if (avatar) this.state.player.avatar = avatar;
    this.notify();

    await db.updateProfile(this.state.player._dbId, {
      username: this.state.player.username,
      avatar: this.state.player.avatar
    });
  }

  // --- DAILY BONUS (AUTHORITATIVE RPC) ---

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
    if (!key) return { success: false, error: 'Authentication required' };

    try {
      const res = await db.claimDailyBonus(reward, key);
      if (res && res.success) {
        this.state.lastDailyBonusClaimTime = Date.now();
        const newBal = res.balance !== undefined ? res.balance : res.new_balance;
        if (newBal !== undefined && this.state.player) {
          this.state.player.rpsCoins = newBal;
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

  // --- LOCAL PRACTICE MATCH RECORDING (FREE PLAY ONLY) ---

  recordPracticeMatch(result, opponentName, playerChoice, opponentChoice) {
    if (!this.state.player) return;

    // Track practice move stats in memory
    if (this.state.player.moveStats && playerChoice) {
      this.state.player.moveStats[playerChoice] = (this.state.player.moveStats[playerChoice] || 0) + 1;
    }

    const matchRecord = {
      id: 'practice_' + Date.now(),
      player1: this.state.player.username,
      choice1: playerChoice,
      player2: opponentName,
      choice2: opponentChoice,
      winner: result === 'VICTORY' ? this.state.player.username : (result === 'DEFEAT' ? opponentName : 'DRAW'),
      time: 'Just now',
      rpsCoinsDelta: 0,
      eloDelta: 0,
      mode: 'free',
      isTournament: false,
      isPractice: true
    };

    this.state.gameHistory.unshift(matchRecord);
    if (this.state.gameHistory.length > 30) {
      this.state.gameHistory.pop();
    }

    this.notify();
  }

  // --- ACHIEVEMENTS CLAIMING (AUTHORITATIVE RPC) ---

  async claimAchievement(achId) {
    const ach = CONFIG.ACHIEVEMENTS.find(a => a.id === achId);
    const entry = this.state.achievements[achId];

    if (!ach || !entry || !entry.unlocked || entry.claimed) {
      return { success: false, error: 'Achievement not ready to claim' };
    }

    const key = this.getPlayerKey();
    if (!key) return { success: false, error: 'Authentication required' };

    try {
      const res = await db.claimAchievement(achId, key);
      if (res && res.success) {
        entry.claimed = true;
        const newBal = res.balance !== undefined ? res.balance : res.new_balance;
        if (newBal !== undefined && this.state.player) {
          this.state.player.rpsCoins = newBal;
        }
        this.notify();
        return { success: true, reward: ach.rewardCoins };
      } else {
        return { success: false, error: res?.error || 'Failed to claim achievement' };
      }
    } catch (err) {
      console.error('Achievement claim error:', err);
      return { success: false, error: err.message || 'Failed to claim achievement' };
    }
  }

  // --- TOURNAMENTS REGISTRATION (AUTHORITATIVE RPC) ---

  async registerForTournament(tournId) {
    const tourn = this.state.tournaments.find(t => t.id === tournId);
    if (!tourn) return { success: false, error: 'Tournament not found' };
    if (tourn.registered) return { success: false, error: 'Already registered' };
    if (tourn.status === 'COMPLETED') return { success: false, error: 'Tournament has completed' };

    if (!this.state.player || this.state.player.rpsCoins < tourn.entryFee) {
      return { success: false, error: `Insufficient RPS Coins. Requires ${tourn.entryFee} RPS.` };
    }

    const key = this.getPlayerKey();
    if (!key) return { success: false, error: 'Authentication required' };

    try {
      const res = await db.joinTournament(tournId, key);
      if (res && res.success) {
        const newBal = res.balance !== undefined ? res.balance : res.new_balance;
        if (newBal !== undefined && this.state.player) {
          this.state.player.rpsCoins = newBal;
        }
        tourn.registered = true;
        this.notify();
        return { success: true, tournament: tourn };
      } else {
        return { success: false, error: res?.error || 'Failed to register for tournament' };
      }
    } catch (err) {
      console.error('Tournament registration error:', err);
      return { success: false, error: err.message || 'Failed to join tournament' };
    }
  }

  // --- CLIENT SETTINGS MUTATIONS ---

  async updateSettings(updates) {
    this.state.settings = { ...this.state.settings, ...updates };
    this.saveClientSettings();
    this.notify();

    if (this.state.player?._dbId) {
      try {
        await db.updateSettings(this.state.player._dbId, updates);
      } catch (err) {
        console.warn('Failed to sync settings to Supabase:', err);
      }
    }
  }

  // --- RESET COMBAT STATS (AUTHORITATIVE RPC) ---

  async resetAll() {
    const key = this.getPlayerKey();
    if (!key) return;

    try {
      await db.resetPlayer(key);
      await this.init();
    } catch (err) {
      console.error('Failed to reset player in Supabase:', err);
    }
  }
}

export const store = new StateStore();
