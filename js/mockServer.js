/**
 * RPS - Mock Server & Competitive AI Engine
 * Non-authoritative client simulator for Cloudflare Workers / Durable Objects.
 * Evaluates tactical RPS combat logic, AI playstyles, and dynamic ELO leaderboard sorting.
 */

import { CONFIG } from './config.js';
import { store } from './state.js';

class MockServerAdapter {
  constructor() {
    this.activeMatches = new Map();
  }

  /**
   * Simulates network latency
   */
  async _delay(minMs = 180, maxMs = 450) {
    const ms = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Matchmaking API: Finds an opponent and creates a server session
   */
  async findMatch(playerData, gameMode = 'free', customOpponentName = null, tournId = null) {
    await this._delay(CONFIG.GAMEPLAY.MATCHMAKING_MIN_DELAY_MS, CONFIG.GAMEPLAY.MATCHMAKING_MAX_DELAY_MS);

    let opponent;
    if (customOpponentName) {
      opponent = CONFIG.BOT_PROFILES.find(b => b.name === customOpponentName) || {
        name: customOpponentName,
        avatar: '🤖',
        rank: 'Diamond I',
        elo: 1600,
        streak: 3,
        winRate: 60,
        playstyle: 'UNPREDICTABLE'
      };
    } else {
      // Find opponent close to player's ELO
      const playerElo = playerData.eloRating || 1400;
      const sorted = [...CONFIG.BOT_PROFILES].sort((a, b) => Math.abs(a.elo - playerElo) - Math.abs(b.elo - playerElo));
      const pool = sorted.slice(0, 4);
      opponent = { ...pool[Math.floor(Math.random() * pool.length)] };
    }

    const matchId = 'match_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);

    const session = {
      matchId,
      opponent,
      playerData,
      gameMode,
      tournId,
      startTime: Date.now(),
      status: 'AWAITING_CHOICES'
    };

    this.activeMatches.set(matchId, session);

    return {
      success: true,
      matchId,
      opponent,
      gameMode,
      tournId,
      serverTimestamp: Date.now()
    };
  }

  /**
   * Submit Choice API: AI determines move based on combat strategy.
   * Client NEVER authoritatively decides winner or coin rewards.
   */
  async submitChoice(matchId, playerChoice) {
    await this._delay(200, 500);

    const session = this.activeMatches.get(matchId);
    if (!session) {
      throw new Error('Match session expired or invalid');
    }

    const opponent = session.opponent;
    const opponentChoice = this._determineBotMove(opponent.playstyle, playerChoice);

    // Compute Result
    let result = 'DRAW';
    let eloDelta = CONFIG.GAMEPLAY.DRAW_ELO_DELTA;
    let rpsCoinsDelta = 0;

    if (playerChoice === opponentChoice) {
      result = 'DRAW';
      eloDelta = CONFIG.GAMEPLAY.DRAW_ELO_DELTA;
      if (session.gameMode === 'coins') {
        rpsCoinsDelta = CONFIG.GAME_MODES.COINS.drawReward;
      }
    } else if (
      (playerChoice === 'rock' && opponentChoice === 'scissors') ||
      (playerChoice === 'paper' && opponentChoice === 'rock') ||
      (playerChoice === 'scissors' && opponentChoice === 'paper')
    ) {
      result = 'VICTORY';
      eloDelta = CONFIG.GAMEPLAY.WIN_ELO_DELTA;
      if (session.gameMode === 'coins') {
        rpsCoinsDelta = CONFIG.GAME_MODES.COINS.winReward;
      }
    } else {
      result = 'DEFEAT';
      eloDelta = -CONFIG.GAMEPLAY.LOSS_ELO_DELTA;
      if (session.gameMode === 'coins') {
        rpsCoinsDelta = -CONFIG.GAME_MODES.COINS.lossPenalty;
      }
    }

    session.status = 'RESOLVED';
    session.result = result;
    session.playerChoice = playerChoice;
    session.opponentChoice = opponentChoice;
    session.rpsCoinsDelta = rpsCoinsDelta;
    session.eloDelta = eloDelta;

    return {
      success: true,
      matchId,
      playerChoice,
      opponentChoice,
      result, // 'VICTORY' | 'DEFEAT' | 'DRAW'
      rpsCoinsDelta,
      eloDelta,
      gameMode: session.gameMode,
      tournId: session.tournId,
      explanation: this._getExplanation(playerChoice, opponentChoice, result)
    };
  }

  _determineBotMove(playstyle, playerChoice) {
    const choices = ['rock', 'paper', 'scissors'];
    const counters = { rock: 'paper', paper: 'scissors', scissors: 'rock' };

    const roll = Math.random();

    switch (playstyle) {
      case 'COUNTER':
        if (roll < 0.55 && playerChoice) {
          return counters[playerChoice];
        }
        return choices[Math.floor(Math.random() * choices.length)];

      case 'AGGRESSIVE':
        if (roll < 0.60) return 'rock';
        if (roll < 0.80) return 'scissors';
        return 'paper';

      case 'DEFENSIVE':
        if (roll < 0.60) return 'paper';
        if (roll < 0.80) return 'rock';
        return 'scissors';

      case 'PATTERN':
        if (roll < 0.50) return 'scissors';
        if (roll < 0.75) return 'rock';
        return 'paper';

      default:
        return choices[Math.floor(Math.random() * choices.length)];
    }
  }

  _getExplanation(pChoice, oChoice, result) {
    if (result === 'DRAW') {
      return `Both combatants locked ${pChoice.toUpperCase()}! Standoff.`;
    }
    const capP = pChoice.toUpperCase();
    const capO = oChoice.toUpperCase();
    if (pChoice === 'rock' && oChoice === 'scissors') return 'Your ROCK crushed enemy SCISSORS!';
    if (pChoice === 'paper' && oChoice === 'rock') return 'Your PAPER covered enemy ROCK!';
    if (pChoice === 'scissors' && oChoice === 'paper') return 'Your SCISSORS sliced enemy PAPER!';
    if (oChoice === 'rock' && pChoice === 'scissors') return 'Enemy ROCK shattered your SCISSORS!';
    if (oChoice === 'paper' && pChoice === 'rock') return 'Enemy PAPER enveloped your ROCK!';
    if (oChoice === 'scissors' && pChoice === 'paper') return 'Enemy SCISSORS cut through your PAPER!';
    return `${capP} vs ${capO}`;
  }

  /**
   * Fetch Dynamic Competitive Leaderboard
   * Integrates the real player directly into the sorted rankings based on live ELO rating!
   */
  async fetchLeaderboard() {
    await this._delay(100, 250);
    const p = store.getState().player;
    const totalMatches = p.wins + p.losses + p.draws;
    const playerWinRate = totalMatches > 0 ? Math.round((p.wins / totalMatches) * 100) : 0;

    const allDuelists = [
      ...CONFIG.BOT_PROFILES.map(b => ({
        username: b.name,
        avatar: b.avatar,
        rankTier: b.rank,
        elo: b.elo,
        streak: b.streak,
        winRate: b.winRate,
        isPlayer: false
      })),
      {
        username: p.username,
        avatar: p.avatar,
        rankTier: p.rankTier,
        elo: p.eloRating,
        streak: p.currentStreak,
        winRate: playerWinRate,
        isPlayer: true
      }
    ];

    allDuelists.sort((a, b) => b.elo - a.elo);

    return allDuelists.map((d, idx) => ({
      rank: idx + 1,
      ...d
    }));
  }

  /**
   * Fetch Tournaments API
   */
  async fetchTournaments() {
    await this._delay(100, 200);
    return store.getState().tournaments;
  }

  /**
   * Join Tournament API
   */
  async joinTournament(tournId) {
    await this._delay(180, 350);
    return store.registerForTournament(tournId);
  }
}

export const serverApi = new MockServerAdapter();
