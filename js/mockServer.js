/**
 * RPS - Mock Server Adapter (Cloudflare Worker & Durable Object Simulation)
 *
 * NOTE: The client is deliberately non-authoritative.
 * When migrating to a real Cloudflare Worker / Durable Object / Supabase stack,
 * this module will be replaced with real fetch() / WebSocket calls to the Worker endpoint.
 */

import { CONFIG } from './config.js';

class MockServerAdapter {
  constructor() {
    this.activeMatches = new Map();
  }

  /**
   * Simulates network latency
   */
  async _delay(minMs = 200, maxMs = 600) {
    const ms = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Matchmaking API: Finds an opponent and creates a Durable Object session
   */
  async findMatch(playerData) {
    await this._delay(CONFIG.GAMEPLAY.MATCHMAKING_MIN_DELAY_MS, CONFIG.GAMEPLAY.MATCHMAKING_MAX_DELAY_MS);

    // Pick a random opponent from bot roster
    const botIndex = Math.floor(Math.random() * CONFIG.BOT_PROFILES.length);
    const opponent = { ...CONFIG.BOT_PROFILES[botIndex] };

    const matchId = 'match_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const serverSeed = 'seed_' + Math.random().toString(16).substring(2);

    const session = {
      matchId,
      serverSeed,
      opponent,
      startTime: Date.now(),
      status: 'AWAITING_CHOICES'
    };

    this.activeMatches.set(matchId, session);

    return {
      success: true,
      matchId,
      opponent,
      serverTimestamp: Date.now()
    };
  }

  /**
   * Submit Choice API: Server determines opponent move, evaluates winner, and computes rewards.
   * Client NEVER decides who wins or the coin delta.
   */
  async submitChoice(matchId, playerChoice) {
    await this._delay(300, 700);

    const session = this.activeMatches.get(matchId);
    if (!session) {
      throw new Error('Match session expired or invalid');
    }

    // Server-side Bot Decision Matrix
    const choices = ['rock', 'paper', 'scissors'];
    // 33% rock, 33% paper, 33% scissors with slight organic randomness
    const opponentChoice = choices[Math.floor(Math.random() * choices.length)];

    // Server Authoritative Result Computation
    let result = 'DRAW';
    let coinsDelta = CONFIG.GAMEPLAY.DRAW_REWARD_COINS;

    if (playerChoice === opponentChoice) {
      result = 'DRAW';
      coinsDelta = CONFIG.GAMEPLAY.DRAW_REWARD_COINS;
    } else if (
      (playerChoice === 'rock' && opponentChoice === 'scissors') ||
      (playerChoice === 'paper' && opponentChoice === 'rock') ||
      (playerChoice === 'scissors' && opponentChoice === 'paper')
    ) {
      result = 'VICTORY';
      coinsDelta = CONFIG.GAMEPLAY.WIN_REWARD_COINS;
    } else {
      result = 'DEFEAT';
      coinsDelta = -CONFIG.GAMEPLAY.LOSS_PENALTY_COINS;
    }

    session.status = 'RESOLVED';
    session.result = result;
    session.playerChoice = playerChoice;
    session.opponentChoice = opponentChoice;
    session.coinsDelta = coinsDelta;

    const cryptProof = 'proof_' + btoa(matchId + ':' + result + ':' + session.serverSeed).substring(0, 16);

    return {
      success: true,
      matchId,
      playerChoice,
      opponentChoice,
      result, // 'VICTORY' | 'DEFEAT' | 'DRAW'
      coinsDelta,
      proofHash: cryptProof,
      explanation: this._getExplanation(playerChoice, opponentChoice, result)
    };
  }

  _getExplanation(pChoice, oChoice, result) {
    if (result === 'DRAW') {
      return `Both picked ${pChoice.toUpperCase()}! Standoff.`;
    }
    const capP = pChoice.toUpperCase();
    const capO = oChoice.toUpperCase();
    if (pChoice === 'rock' && oChoice === 'scissors') return 'ROCK crushes SCISSORS!';
    if (pChoice === 'paper' && oChoice === 'rock') return 'PAPER covers ROCK!';
    if (pChoice === 'scissors' && oChoice === 'paper') return 'SCISSORS cuts PAPER!';
    if (oChoice === 'rock' && pChoice === 'scissors') return 'Enemy ROCK crushed your SCISSORS!';
    if (oChoice === 'paper' && pChoice === 'rock') return 'Enemy PAPER covered your ROCK!';
    if (oChoice === 'scissors' && pChoice === 'paper') return 'Enemy SCISSORS cut your PAPER!';
    return `${capP} vs ${capO}`;
  }

  /**
   * Deposit Mock API
   */
  async processDeposit(walletAddress, amount) {
    await this._delay(500, 1000);
    return {
      success: true,
      txHash: '0x' + Math.random().toString(16).substring(2, 14),
      amountAdded: Number(amount)
    };
  }

  /**
   * Withdraw Mock API
   */
  async processWithdraw(walletAddress, amount) {
    await this._delay(600, 1200);
    return {
      success: true,
      txHash: '0x' + Math.random().toString(16).substring(2, 14),
      amountDeducted: Number(amount)
    };
  }

  /**
   * Fetch Leaderboard API
   */
  async fetchLeaderboard() {
    await this._delay(150, 400);
    return [
      { rank: 1, username: 'ZeroLag', avatar: '🌐', wins: 284, winRate: 82, streak: 12, coins: 28400, tier: 'Grandmaster' },
      { rank: 2, username: 'GlitchReaper', avatar: '💀', wins: 219, winRate: 79, streak: 9, coins: 21900, tier: 'Challenger' },
      { rank: 3, username: 'NeonValkyrie', avatar: '⚡', wins: 185, winRate: 74, streak: 7, coins: 18500, tier: 'Master I' },
      { rank: 4, username: 'CyberSamurai', avatar: '⚔️', wins: 142, winRate: 68, streak: 4, coins: 14200, tier: 'Diamond III' },
      { rank: 5, username: 'HyperNova', avatar: '💥', wins: 110, winRate: 66, streak: 5, coins: 11000, tier: 'Diamond I' },
      { rank: 6, username: 'KryptonX', avatar: '🤖', wins: 88, winRate: 59, streak: 2, coins: 8800, tier: 'Platinum II' },
      { rank: 7, username: 'PixelPhantom', avatar: '👻', wins: 76, winRate: 55, streak: 3, coins: 7600, tier: 'Platinum IV' },
      { rank: 8, username: 'ShadowByte', avatar: '👾', wins: 64, winRate: 52, streak: 1, coins: 6400, tier: 'Gold I' }
    ];
  }
}

export const serverApi = new MockServerAdapter();
