/**
 * RPS - Game Configuration & Asset Placeholders
 * Ready for Cloudflare R2, Workers, Durable Objects, and Supabase integration.
 */

export const CONFIG = {
  APP_NAME: 'RPS',
  VERSION: '1.0.0-PROTOTYPE',
  
  // Cloudflare R2 Audio Asset Placeholders
  // When deploying to production with R2, update R2_BUCKET_BASE_URL to your public bucket endpoint
  R2_BUCKET_BASE_URL: 'https://r2.rps-game.network/assets/audio',
  AUDIO_ASSETS: {
    UI_CLICK: '/sfx/ui_click.mp3',
    SELECTION: '/sfx/selection_lock.mp3',
    COUNTDOWN_TICK: '/sfx/countdown_tick.mp3',
    COUNTDOWN_URGENT: '/sfx/countdown_urgent.mp3',
    MATCH_FOUND: '/sfx/match_found.mp3',
    CLASH_IMPACT: '/sfx/clash_impact.mp3',
    VICTORY: '/sfx/victory_fanfare.mp3',
    DEFEAT: '/sfx/defeat_tone.mp3',
    GLITCH: '/sfx/glitch_buzz.mp3',
    BGM: '/music/cyber_arena_bgm.mp3'
  },

  // Game Rules & Economy
  GAMEPLAY: {
    COUNTDOWN_SECONDS: 10,
    WIN_REWARD_COINS: 100,
    LOSS_PENALTY_COINS: 50,
    DRAW_REWARD_COINS: 10,
    WIN_STREAK_BONUS_MULTIPLIER: 1.25,
    MATCHMAKING_MIN_DELAY_MS: 800,
    MATCHMAKING_MAX_DELAY_MS: 2400,
    CLASH_DURATION_MS: 2000
  },

  // Bot Roster for Local Sandbox / Simulation
  BOT_PROFILES: [
    { name: 'CyberSamurai', avatar: '⚔️', rank: 'Diamond III', streak: 4, winRate: 68 },
    { name: 'NeonValkyrie', avatar: '⚡', rank: 'Master I', streak: 7, winRate: 74 },
    { name: 'KryptonX', avatar: '🤖', rank: 'Platinum II', streak: 2, winRate: 59 },
    { name: 'ZeroLag', avatar: '🌐', rank: 'Grandmaster', streak: 12, winRate: 82 },
    { name: 'ShadowByte', avatar: '👾', rank: 'Gold I', streak: 1, winRate: 52 },
    { name: 'HyperNova', avatar: '💥', rank: 'Diamond I', streak: 5, winRate: 66 },
    { name: 'PixelPhantom', avatar: '👻', rank: 'Platinum IV', streak: 3, winRate: 55 },
    { name: 'GlitchReaper', avatar: '💀', rank: 'Challenger', streak: 9, winRate: 79 }
  ],

  // Ranks Hierarchy
  RANKS: [
    { name: 'Bronze', minWins: 0, color: '#cd7f32' },
    { name: 'Silver', minWins: 10, color: '#c0c0c0' },
    { name: 'Gold', minWins: 25, color: '#ffd700' },
    { name: 'Platinum', minWins: 50, color: '#00f0ff' },
    { name: 'Diamond', minWins: 100, color: '#b9f2ff' },
    { name: 'Master', minWins: 250, color: '#9d00ff' },
    { name: 'Grandmaster', minWins: 500, color: '#ff0055' }
  ],

  // Supported Web3 Networks (for future wallet integration)
  NETWORKS: [
    { id: 42161, name: 'Arbitrum One', symbol: 'ETH', rpcUrl: 'https://arb1.arbitrum.io/rpc' },
    { id: 137, name: 'Polygon Mainnet', symbol: 'POL', rpcUrl: 'https://polygon-rpc.com' },
    { id: 8453, name: 'Base', symbol: 'ETH', rpcUrl: 'https://mainnet.base.org' },
    { id: 101, name: 'Solana Mainnet', symbol: 'SOL', rpcUrl: 'https://api.mainnet-beta.solana.com' }
  ]
};
