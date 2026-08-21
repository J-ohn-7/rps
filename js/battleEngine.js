/**
 * RPS - Client Tactical Battle Engine & Bot Opponent Simulation
 * Handles local match timing, AI tactical move selection, and clash resolution.
 * All persistent outcomes, coin adjustments, and rating changes are written authoritatively to Supabase.
 */

import { CONFIG } from './config.js';

class BattleEngine {
  constructor() {
    this.activeMatches = new Map();
  }

  async delay(minMs = 200, maxMs = 450) {
    const ms = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Finds an opponent based on player ELO or custom name for tournaments
   */
  async findMatch(playerData, gameMode = 'free', customOpponentName = null, tournId = null) {
    await this.delay(CONFIG.GAMEPLAY.MATCHMAKING_MIN_DELAY_MS, CONFIG.GAMEPLAY.MATCHMAKING_MAX_DELAY_MS);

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
      const playerElo = playerData?.eloRating || 1400;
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
   * Evaluates clash between player choice and AI opponent choice
   */
  async submitChoice(matchId, playerChoice) {
    await this.delay(200, 450);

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
      result,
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
      return `Both duelists locked ${pChoice.toUpperCase()}! Standoff.`;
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
}

export const battleEngine = new BattleEngine();
