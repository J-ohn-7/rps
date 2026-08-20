/**
 * RPS - State Management Store
 * Handles local reactive state and persistent user profile data.
 */

import { CONFIG } from './config.js';

const STORAGE_KEY = 'RPS_ARCADE_STATE_V1';

// Initial default state
const DEFAULT_STATE = {
  player: {
    username: 'CyberChallenger',
    avatar: '⚡',
    rpsCoins: 1250,
    wins: 14,
    losses: 6,
    draws: 2,
    currentStreak: 3,
    bestStreak: 7,
    rank: 'Platinum II'
  },
  wallet: {
    connected: false,
    address: null,
    network: 'Arbitrum One',
    rpsPriceUsd: 0.08,
    transactions: [
      { id: 'tx_01', type: 'Welcome Bonus', amount: 500, time: '2 hours ago', status: 'Confirmed', hash: '0x7f2a...9b1c' },
      { id: 'tx_02', type: 'Battle Reward', amount: 150, time: '1 hour ago', status: 'Confirmed', hash: '0x3c8e...a12d' }
    ]
  },
  settings: {
    soundEnabled: true,
    soundVolume: 0.8,
    musicEnabled: true,
    musicVolume: 0.5,
    vfxEnabled: true,
    screenShakeEnabled: true,
    glitchEffectsEnabled: true
  },
  recentBattles: [
    { id: 'b_01', player1: 'CyberChallenger', choice1: 'rock', player2: 'NeonValkyrie', choice2: 'scissors', winner: 'CyberChallenger', time: '5m ago', coins: 125 },
    { id: 'b_02', player1: 'ZeroLag', choice1: 'paper', player2: 'ShadowByte', choice2: 'rock', winner: 'ZeroLag', time: '12m ago', coins: 100 },
    { id: 'b_03', player1: 'CyberSamurai', choice1: 'scissors', player2: 'KryptonX', choice2: 'paper', winner: 'CyberSamurai', time: '18m ago', coins: 150 },
    { id: 'b_04', player1: 'GlitchReaper', choice1: 'rock', player2: 'CyberChallenger', choice2: 'scissors', winner: 'GlitchReaper', time: '30m ago', coins: 100 }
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

  updateCoins(delta) {
    this.state.player.rpsCoins = Math.max(0, this.state.player.rpsCoins + delta);
    this.notify();
  }

  recordMatchResult(result, opponentName, playerChoice, opponentChoice, coinsDelta) {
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

    this.updateCoins(coinsDelta);

    // Add to recent battles
    const newBattle = {
      id: 'b_' + Date.now(),
      player1: p.username,
      choice1: playerChoice,
      player2: opponentName,
      choice2: opponentChoice,
      winner: result === 'VICTORY' ? p.username : (result === 'DEFEAT' ? opponentName : 'DRAW'),
      time: 'Just now',
      coins: Math.abs(coinsDelta)
    };

    this.state.recentBattles.unshift(newBattle);
    if (this.state.recentBattles.length > 20) {
      this.state.recentBattles.pop();
    }

    // Add to wallet history if coin changed
    if (coinsDelta !== 0) {
      this.state.wallet.transactions.unshift({
        id: 'tx_' + Date.now(),
        type: coinsDelta > 0 ? 'Battle Reward' : 'Battle Stake Loss',
        amount: coinsDelta,
        time: 'Just now',
        status: 'Confirmed',
        hash: '0x' + Math.random().toString(16).substring(2, 10) + '...' + Math.random().toString(16).substring(2, 6)
      });
    }

    this.notify();
  }

  updateWallet(updates) {
    this.state.wallet = { ...this.state.wallet, ...updates };
    this.notify();
  }

  updateSettings(updates) {
    this.state.settings = { ...this.state.settings, ...updates };
    this.notify();
  }

  updateOnlineCount(delta) {
    this.state.onlinePlayersCount = Math.max(800, this.state.onlinePlayersCount + delta);
    this.notify();
  }

  resetAll() {
    this.state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    this.notify();
  }
}

export const store = new StateStore();
