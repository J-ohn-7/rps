/**
 * RPS - State Management Store
 * Handles local reactive state, competitive statistics, separate RPS Coins & Cash balances.
 */

import { CONFIG } from './config.js';

const STORAGE_KEY = 'RPS_COMPETITIVE_STATE_V2';

// Initial default state
const DEFAULT_STATE = {
  player: {
    username: 'CyberChallenger',
    avatar: '⚡',
    rpsCoins: 1250, // In-game currency
    cash: 42.50,    // Real-money balance (completely separate)
    wins: 14,
    losses: 6,
    draws: 2,
    currentStreak: 3,
    bestStreak: 7,
    rank: 'Platinum II'
  },
  settings: {
    soundEnabled: true,
    soundVolume: 0.8,
    musicEnabled: true,
    musicVolume: 0.5,
    vfxEnabled: true,
<<<<<<< HEAD
=======
    screenShakeEnabled: true,
>>>>>>> be0bdd1fa34c2f9ff8f28d32c4f4dfeaa88fcf2d
    glitchEffectsEnabled: true
  },
  gameHistory: [
    { id: 'b_01', player1: 'CyberChallenger', choice1: 'rock', player2: 'NeonValkyrie', choice2: 'scissors', winner: 'CyberChallenger', time: '5m ago', rpsCoinsDelta: 100 },
    { id: 'b_02', player1: 'ZeroLag', choice1: 'paper', player2: 'ShadowByte', choice2: 'rock', winner: 'ZeroLag', time: '12m ago', rpsCoinsDelta: 100 },
    { id: 'b_03', player1: 'CyberSamurai', choice1: 'scissors', player2: 'KryptonX', choice2: 'paper', winner: 'CyberSamurai', time: '18m ago', rpsCoinsDelta: 100 },
    { id: 'b_04', player1: 'GlitchReaper', choice1: 'rock', player2: 'CyberChallenger', choice2: 'scissors', winner: 'GlitchReaper', time: '30m ago', rpsCoinsDelta: -50 }
  ],
  tournaments: [
    {
      id: 'tourn_01',
      name: 'CYBER CLASH',
      format: '64 Players Single Elimination',
      players: 58,
      maxPlayers: 64,
      entryFee: 100,
      prizePool: 5000,
      status: 'UPCOMING',
      startTimeText: 'Starts in 02:14:32',
      isFeatured: true,
      registered: false
    },
    {
      id: 'tourn_02',
      name: 'NEON OPEN CHAMPIONSHIP',
      format: '128 Players Double Bracket',
      players: 112,
      maxPlayers: 128,
      entryFee: 250,
      prizePool: 25000,
      status: 'UPCOMING',
      startTimeText: 'Starts in 06:45:00',
      isFeatured: false,
      registered: false
    },
    {
      id: 'tourn_03',
      name: 'GRAND APEX MASTERS',
      format: '32 Masters Invitational',
      players: 32,
      maxPlayers: 32,
      entryFee: 500,
      prizePool: 12000,
      status: 'LIVE',
      startTimeText: 'Round 3 in Progress',
      isFeatured: false,
      registered: true
    },
    {
      id: 'tourn_04',
      name: 'CYBER BLITZ #104',
      format: '64 Players Rapid Knockout',
      players: 64,
      maxPlayers: 64,
      entryFee: 50,
      prizePool: 2500,
      status: 'COMPLETED',
      startTimeText: 'Ended 1 hour ago',
      winner: 'ZeroLag',
      isFeatured: false,
      registered: false
    },
    {
      id: 'tourn_05',
      name: 'WEEKLY SHOWDOWN #12',
      format: '128 Players Tournament',
      players: 128,
      maxPlayers: 128,
      entryFee: 100,
      prizePool: 10000,
      status: 'COMPLETED',
      startTimeText: 'Ended yesterday',
      winner: 'CyberChallenger',
      isFeatured: false,
      registered: true
    }
  ],
  tournamentHistory: [
    {
      id: 'th_01',
      tournamentName: 'WEEKLY SHOWDOWN #12',
      date: 'Yesterday',
      placement: '1st Place 🏆',
      winnings: 2500,
      status: 'Claimed'
    },
    {
      id: 'th_02',
      tournamentName: 'CYBER BLITZ #102',
      date: '3 days ago',
      placement: 'Quarter-Finals (Top 8)',
      winnings: 250,
      status: 'Claimed'
    }
  ],
  onlinePlayersCount: 1420
};

class StateStore {
  constructor() {
    this.state = this.loadFromStorage();
    this.listeners = new Set();
  }

  loadFromStorage() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        return { ...DEFAULT_STATE, ...parsed };
      }
    } catch (e) {
      console.warn('Could not load state from localStorage:', e);
    }
    return JSON.parse(JSON.stringify(DEFAULT_STATE));
  }

  saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.warn('Could not save state to localStorage:', e);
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
    this.listeners.forEach(fn => fn(this.state));
  }

  updatePlayer(updates) {
    this.state.player = { ...this.state.player, ...updates };
    this.notify();
  }

  updateRpsCoins(delta) {
    this.state.player.rpsCoins = Math.max(0, this.state.player.rpsCoins + delta);
    this.notify();
  }

  recordMatchResult(result, opponentName, playerChoice, opponentChoice, rpsCoinsDelta) {
    const p = this.state.player;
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

    this.updateRpsCoins(rpsCoinsDelta);

    // Add to game history
    const newBattle = {
      id: 'b_' + Date.now(),
      player1: p.username,
      choice1: playerChoice,
      player2: opponentName,
      choice2: opponentChoice,
      winner: result === 'VICTORY' ? p.username : (result === 'DEFEAT' ? opponentName : 'DRAW'),
      time: 'Just now',
      rpsCoinsDelta
    };

    this.state.gameHistory.unshift(newBattle);
    if (this.state.gameHistory.length > 20) {
      this.state.gameHistory.pop();
    }

    this.notify();
  }

  registerForTournament(tournId) {
    const tourn = this.state.tournaments.find(t => t.id === tournId);
    if (!tourn || tourn.registered || tourn.status === 'COMPLETED') return { success: false, error: 'Cannot register' };

    if (this.state.player.rpsCoins < tourn.entryFee) {
      return { success: false, error: 'Insufficient RPS Coins' };
    }

    // Deduct entry fee
    this.updateRpsCoins(-tourn.entryFee);
    tourn.registered = true;
    tourn.players = Math.min(tourn.maxPlayers, tourn.players + 1);

    this.state.tournamentHistory.unshift({
      id: 'th_' + Date.now(),
      tournamentName: tourn.name,
      date: 'Just now',
      placement: 'Registered / Pending',
      winnings: 0,
      status: 'Active'
    });

    this.notify();
    return { success: true };
  }

  updateSettings(updates) {
    this.state.settings = { ...this.state.settings, ...updates };
    this.notify();
  }

<<<<<<< HEAD
=======
  updateOnlineCount(delta) {
    this.state.onlinePlayersCount = Math.max(800, this.state.onlinePlayersCount + delta);
    this.notify();
  }

>>>>>>> be0bdd1fa34c2f9ff8f28d32c4f4dfeaa88fcf2d
  resetAll() {
    this.state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    this.notify();
  }
}

export const store = new StateStore();
