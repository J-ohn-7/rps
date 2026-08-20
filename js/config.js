/**
 * RPS - Game Configuration & Asset Placeholders
 * Ready for Cloudflare R2, Workers, Durable Objects, and Supabase integration.
 */

export const CONFIG = {
  APP_NAME: 'RPS',
  VERSION: '2.0.0-COMPETITIVE',
  
  // Cloudflare R2 Audio Asset Placeholders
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

  // Game Rules & Economy (RPS Coins)
  GAMEPLAY: {
    COUNTDOWN_SECONDS: 10,
    WIN_REWARD_RPS_COINS: 100,
    LOSS_PENALTY_RPS_COINS: 50,
    DRAW_REWARD_RPS_COINS: 10,
    WIN_STREAK_BONUS_MULTIPLIER: 1.25,
    MATCHMAKING_MIN_DELAY_MS: 800,
    MATCHMAKING_MAX_DELAY_MS: 2400,
    CLASH_DURATION_MS: 2000
  },

  // Competitive Bot Roster for Local Sandbox / Simulation
  BOT_PROFILES: [
    { name: 'CyberSamurai', avatar: '⚔️', rank: 'Diamond III', streak: 4, winRate: 68 },
    { name: 'NeonValkyrie', avatar: '⚡', rank: 'Master I', streak: 7, winRate: 74 },
    { name: 'KryptonX', avatar: '🤖', rank: 'Platinum II', streak: 2, winRate: 59 },
    { name: 'ZeroLag', avatar: '🌐', rank: 'Grandmaster', streak: 12, winRate: 82 },
    { name: 'ShadowByte', avatar: '👾', rank: 'Gold I', streak: 1, winRate: 52 },
    { name: 'HyperNova', avatar: '💥', rank: 'Diamond I', streak: 5, winRate: 66 },
    { name: 'PixelGhost', avatar: '👻', rank: 'Platinum IV', streak: 3, winRate: 55 },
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
  ]
};
