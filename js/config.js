/**
 * RPS - Global Game Configuration & System Constants
 * Single source of truth for combat rules, ELO tiers, audio synthesis specs,
 * game modes, tournament parameters, and Supabase backend endpoints.
 */

export const AUDIO_ASSETS = {
  UI_CLICK: 'assets/audio/ui_click.mp3',
  NAV_SWITCH: 'assets/audio/nav_switch.mp3',
  SELECTION: 'assets/audio/selection.mp3',
  COUNTDOWN_TICK: 'assets/audio/countdown_tick.mp3',
  COUNTDOWN_URGENT: 'assets/audio/countdown_urgent.mp3',
  MATCH_FOUND: 'assets/audio/match_found.mp3',
  CLASH_IMPACT: 'assets/audio/clash_impact.mp3',
  VICTORY: 'assets/audio/victory.mp3',
  DEFEAT: 'assets/audio/defeat.mp3',
  GLITCH: 'assets/audio/glitch.mp3'
};

if (typeof window !== 'undefined') {
  window.AUDIO_ASSETS = AUDIO_ASSETS;
}

export const CONFIG = {
  AUDIO_ASSETS,
  SUPABASE: {
    PROJECT_ID: 'rtpwocwkbotwhvjvvxni',
    URL: 'https://rtpwocwkbotwhvjvvxni.supabase.co',
    ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ0cHdvY3drYm90d2h2anZ2eG5pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODczMjMyNTksImV4cCI6MjEwMjg5OTI1OX0.r5jtNmFXRhdqmURp_opG-g5VxqFmcMdLtCOwi1uiGPM'
  },

  GAMEPLAY: {
    COUNTDOWN_SECONDS: 10,
    WIN_ELO_DELTA: 25,
    LOSS_ELO_DELTA: 15,
    DRAW_ELO_DELTA: 0,
    MATCHMAKING_MIN_DELAY_MS: 300,
    MATCHMAKING_MAX_DELAY_MS: 800,
    DAILY_BONUS_COINS: 250,
    DAILY_BONUS_INTERVAL_MS: 24 * 60 * 60 * 1000 // 24 Hours
  },

  // Game Modes
  GAME_MODES: {
    FREE: {
      id: 'free',
      name: 'FREE PLAY',
      badge: 'CASUAL',
      description: 'Quick match with 0 coin stakes. Perfect for practicing and building ELO.',
      entryFee: 0,
      winReward: 0,
      lossPenalty: 0,
      drawReward: 0,
      eloActive: true
    },
    COINS: {
      id: 'coins',
      name: 'RPS COIN DUEL',
      badge: 'STAKES MATCH',
      description: 'Wager 50 RPS Coins in intense 1v1 combat. Winner takes 100 RPS Coins!',
      entryFee: 50,
      winReward: 100,
      lossPenalty: 50,
      drawReward: 10,
      eloActive: true
    },
    TOURNAMENT: {
      id: 'tournament',
      name: 'TOURNAMENT MATCH',
      badge: 'COMPETITIVE',
      description: '8-player knockout bracket with grand prize pools.',
      entryFee: 0,
      winReward: 0,
      lossPenalty: 0,
      drawReward: 0,
      eloActive: true
    }
  },

  RANKS: [
    { name: 'Bronze I', minElo: 0, badge: '🥉', color: '#cd7f32' },
    { name: 'Silver I', minElo: 1100, badge: '🥈', color: '#c0c0c0' },
    { name: 'Gold I', minElo: 1250, badge: '🥇', color: '#ffd700' },
    { name: 'Platinum II', minElo: 1400, badge: '💠', color: '#00f0ff' },
    { name: 'Diamond I', minElo: 1600, badge: '💎', color: '#b9f2ff' },
    { name: 'Master', minElo: 1850, badge: '🔥', color: '#ff0055' },
    { name: 'Grandmaster', minElo: 2100, badge: '⚡', color: '#9d00ff' },
    { name: 'Challenger', minElo: 2300, badge: '👑', color: '#ffffff' }
  ],

  AVATARS: [
    { id: 'av_1', icon: '⚡', name: 'Volt Raider' },
    { id: 'av_2', icon: '🤖', name: 'Cyber Android' },
    { id: 'av_3', icon: '🌐', name: 'Zero Lag' },
    { id: 'av_4', icon: '🗡️', name: 'Cyber Samurai' },
    { id: 'av_5', icon: '👾', name: 'Pixel Ghost' },
    { id: 'av_6', icon: '🦅', name: 'Neon Valkyrie' },
    { id: 'av_7', icon: '💀', name: 'Glitch Reaper' },
    { id: 'av_8', icon: '🔮', name: 'Void Walker' },
    { id: 'av_9', icon: '🛡️', name: 'Aegis Sentinel' },
    { id: 'av_10', icon: '🔥', name: 'Hyper Nova' },
    { id: 'av_11', icon: '☣️', name: 'Krypton X' },
    { id: 'av_12', icon: '🐍', name: 'Shadow Byte' }
  ],

  ACHIEVEMENTS: [
    {
      id: 'ach_first_blood',
      title: 'First Blood',
      description: 'Win your first competitive RPS duel.',
      rewardCoins: 100,
      icon: '🩸',
      conditionType: 'wins',
      target: 1
    },
    {
      id: 'ach_triple_threat',
      title: 'Triple Threat',
      description: 'Reach a win streak of 3 consecutive victories.',
      rewardCoins: 200,
      icon: '🔥',
      conditionType: 'streak',
      target: 3
    },
    {
      id: 'ach_ten_victories',
      title: 'Combat Veteran',
      description: 'Achieve 10 total victories in the arena.',
      rewardCoins: 300,
      icon: '🎖️',
      conditionType: 'wins',
      target: 10
    },
    {
      id: 'ach_rock_crusher',
      title: 'Bedrock Smasher',
      description: 'Use Rock 10 times in combat.',
      rewardCoins: 150,
      icon: '🪨',
      conditionType: 'rock_moves',
      target: 10
    },
    {
      id: 'ach_paper_master',
      title: 'Origami Master',
      description: 'Use Paper 10 times in combat.',
      rewardCoins: 150,
      icon: '📄',
      conditionType: 'paper_moves',
      target: 10
    },
    {
      id: 'ach_blade_runner',
      title: 'Blade Runner',
      description: 'Use Scissors 10 times in combat.',
      rewardCoins: 150,
      icon: '✂️',
      conditionType: 'scissors_moves',
      target: 10
    },
    {
      id: 'ach_high_roller',
      title: 'High Roller',
      description: 'Accumulate 2,500 total RPS Coins in your balance.',
      rewardCoins: 500,
      icon: '🪙',
      conditionType: 'coins',
      target: 2500
    },
    {
      id: 'ach_tournament_champ',
      title: 'Tournament Champion',
      description: 'Win 1st place in any 8-player bracket tournament.',
      rewardCoins: 1000,
      icon: '🏆',
      conditionType: 'tournament_win',
      target: 1
    }
  ],

  DEFAULT_TOURNAMENTS: [
    {
      id: 'tourn_cyber_clash',
      name: 'CYBER CLASH #01',
      format: '8-Player Single Elimination',
      maxPlayers: 8,
      entryFee: 100,
      prizePool: 650,
      status: 'OPEN',
      startTimeText: 'Starts in 12m',
      isFeatured: true,
      registered: false,
      currentRound: 1,
      bracket: null,
      winner: null
    },
    {
      id: 'tourn_neon_masters',
      name: 'NEON OPEN MASTERS',
      format: '8-Player Single Elimination',
      maxPlayers: 8,
      entryFee: 250,
      prizePool: 1800,
      status: 'OPEN',
      startTimeText: 'Starts in 45m',
      isFeatured: false,
      registered: false,
      currentRound: 1,
      bracket: null,
      winner: null
    },
    {
      id: 'tourn_grand_apex',
      name: 'GRAND APEX SHOWDOWN',
      format: '8-Player Single Elimination',
      maxPlayers: 8,
      entryFee: 500,
      prizePool: 3600,
      status: 'OPEN',
      startTimeText: 'Starts in 2h 15m',
      isFeatured: false,
      registered: false,
      currentRound: 1,
      bracket: null,
      winner: null
    }
  ],

  BOT_PROFILES: [
    { name: 'GlitchReaper', avatar: '💀', rank: 'Challenger', elo: 2350, streak: 9, winRate: 88, playstyle: 'COUNTER' },
    { name: 'ZeroLag', avatar: '🌐', rank: 'Grandmaster', elo: 2180, streak: 12, winRate: 82, playstyle: 'AGGRESSIVE' },
    { name: 'NeonValkyrie', avatar: '🦅', rank: 'Master', elo: 1920, streak: 7, winRate: 75, playstyle: 'PATTERN' },
    { name: 'CyberSamurai', avatar: '🗡️', rank: 'Diamond I', elo: 1740, streak: 4, winRate: 68, playstyle: 'DEFENSIVE' },
    { name: 'HyperNova', avatar: '🔥', rank: 'Diamond I', elo: 1650, streak: 5, winRate: 64, playstyle: 'AGGRESSIVE' },
    { name: 'KryptonX', avatar: '☣️', rank: 'Platinum II', elo: 1480, streak: 2, winRate: 58, playstyle: 'COUNTER' },
    { name: 'PixelGhost', avatar: '👾', rank: 'Platinum II', elo: 1420, streak: 3, winRate: 54, playstyle: 'PATTERN' },
    { name: 'ShadowByte', avatar: '🐍', rank: 'Gold I', elo: 1310, streak: 1, winRate: 50, playstyle: 'DEFENSIVE' },
    { name: 'AegisGuard', avatar: '🛡️', rank: 'Gold I', elo: 1250, streak: 2, winRate: 48, playstyle: 'COUNTER' },
    { name: 'VoidWalker', avatar: '🔮', rank: 'Silver I', elo: 1120, streak: 0, winRate: 42, playstyle: 'AGGRESSIVE' }
  ]
};
