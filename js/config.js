/**
 * RPS - Game Configuration & Core Constants
 * Defines gameplay economy, ranking tiers, cyber avatars, achievements, daily missions, and bot profiles.
 */

export const CONFIG = {
  APP_NAME: 'RPS',
  VERSION: '3.0.0-COMPETITIVE',

  // Gameplay & Economy Constants (RPS Coins)
  GAMEPLAY: {
    COUNTDOWN_SECONDS: 10,
    WIN_REWARD_RPS_COINS: 100,
    LOSS_PENALTY_RPS_COINS: 50,
    DRAW_REWARD_RPS_COINS: 15,
    WIN_ELO_DELTA: 25,
    LOSS_ELO_DELTA: 15,
    DRAW_ELO_DELTA: 0,
    DAILY_BONUS_COINS: 250,
    DAILY_BONUS_INTERVAL_MS: 24 * 60 * 60 * 1000, // 24 hours
    MATCHMAKING_MIN_DELAY_MS: 600,
    MATCHMAKING_MAX_DELAY_MS: 1800,
    CLASH_DURATION_MS: 1600
  },

  // 12 Cyber Avatars Available for Player Customization
  AVATARS: [
    { id: 'av_01', icon: '⚡', name: 'Cyber Bolt', description: 'High-voltage tactical duelist' },
    { id: 'av_02', icon: '⚔️', name: 'Neon Blade', description: 'Precision sword-edge master' },
    { id: 'av_03', icon: '💀', name: 'Glitch Reaper', description: 'Feared cyber underworld shadow' },
    { id: 'av_04', icon: '🤖', name: 'Krypton Bot', description: 'Cold analytical calculation unit' },
    { id: 'av_05', icon: '👾', name: 'Retro Invader', description: 'Classic 8-bit arcade spirit' },
    { id: 'av_06', icon: '🌐', name: 'Zero Lag', description: 'Fiber-optic speed demon' },
    { id: 'av_07', icon: '💥', name: 'Hyper Nova', description: 'Explosive cosmic kinetic burst' },
    { id: 'av_08', icon: '👻', name: 'Pixel Ghost', description: 'Phasing through firewall defenses' },
    { id: 'av_09', icon: '🛡️', name: 'Aegis Core', description: 'Impenetrable defense matrix' },
    { id: 'av_10', icon: '🔮', name: 'Void Seer', description: 'Predicts enemy tactical choices' },
    { id: 'av_11', icon: '🦅', name: 'Apex Falcon', description: 'High-altitude strategic combatant' },
    { id: 'av_12', icon: '🐲', name: 'Cyber Drake', description: 'Mythic neon fire champion' }
  ],

  // Ranks & ELO Hierarchy
  RANKS: [
    { name: 'Bronze I', minElo: 0, maxElo: 999, badge: '🥉', color: '#cd7f32' },
    { name: 'Silver I', minElo: 1000, maxElo: 1199, badge: '🥈', color: '#c0c0c0' },
    { name: 'Gold I', minElo: 1200, maxElo: 1399, badge: '🥇', color: '#ffd700' },
    { name: 'Platinum II', minElo: 1400, maxElo: 1599, badge: '💠', color: '#00f0ff' },
    { name: 'Diamond I', minElo: 1600, maxElo: 1799, badge: '💎', color: '#b9f2ff' },
    { name: 'Master', minElo: 1800, maxElo: 1999, badge: '👑', color: '#9d00ff' },
    { name: 'Grandmaster', minElo: 2000, maxElo: 2299, badge: '⚡', color: '#ff0055' },
    { name: 'Challenger', minElo: 2300, maxElo: 9999, badge: '🏆', color: '#00ff88' }
  ],

  // Unlockable Achievements with Real Coin Rewards
  ACHIEVEMENTS: [
    {
      id: 'ach_first_blood',
      title: 'First Blood',
      description: 'Win your first competitive 1v1 RPS duel.',
      rewardCoins: 100,
      icon: '🩸',
      conditionType: 'wins',
      target: 1
    },
    {
      id: 'ach_triple_threat',
      title: 'Triple Threat',
      description: 'Achieve a 3-match win streak.',
      rewardCoins: 200,
      icon: '🔥',
      conditionType: 'streak',
      target: 3
    },
    {
      id: 'ach_ten_victories',
      title: 'Combat Veteran',
      description: 'Accumulate 10 total duel victories.',
      rewardCoins: 300,
      icon: '🎖️',
      conditionType: 'wins',
      target: 10
    },
    {
      id: 'ach_rock_crusher',
      title: 'Bedrock Smasher',
      description: 'Select Rock in 10 battles.',
      rewardCoins: 150,
      icon: '🪨',
      conditionType: 'rock_moves',
      target: 10
    },
    {
      id: 'ach_paper_master',
      title: 'Origami Master',
      description: 'Select Paper in 10 battles.',
      rewardCoins: 150,
      icon: '📄',
      conditionType: 'paper_moves',
      target: 10
    },
    {
      id: 'ach_blade_runner',
      title: 'Blade Runner',
      description: 'Select Scissors in 10 battles.',
      rewardCoins: 150,
      icon: '✂️',
      conditionType: 'scissors_moves',
      target: 10
    },
    {
      id: 'ach_high_roller',
      title: 'High Roller',
      description: 'Amass 2,500 total RPS Coins.',
      rewardCoins: 500,
      icon: '🪙',
      conditionType: 'coins',
      target: 2500
    },
    {
      id: 'ach_tournament_champ',
      title: 'Tournament Champion',
      description: 'Win 1st place in any competitive tournament.',
      rewardCoins: 1000,
      icon: '🏆',
      conditionType: 'tournament_win',
      target: 1
    }
  ],

  // Daily Missions System
  DAILY_MISSIONS: [
    {
      id: 'dm_01',
      title: 'Daily Warrior',
      description: 'Complete 3 competitive duels.',
      target: 3,
      rewardCoins: 150,
      type: 'matches_played'
    },
    {
      id: 'dm_02',
      title: 'Precision Striker',
      description: 'Win 2 matches using Rock or Scissors.',
      target: 2,
      rewardCoins: 120,
      type: 'rock_scissors_wins'
    },
    {
      id: 'dm_03',
      title: 'Streak Builder',
      description: 'Achieve a 2-match winning streak.',
      target: 2,
      rewardCoins: 150,
      type: 'streak'
    }
  ],

  // Initial Tournament Templates
  DEFAULT_TOURNAMENTS: [
    {
      id: 'tourn_cyber_clash',
      name: 'CYBER CLASH #01',
      format: '8-Player Single Elimination',
      maxPlayers: 8,
      entryFee: 100,
      prizePool: 650,
      status: 'OPEN', // OPEN | IN_PROGRESS | COMPLETED
      startTimeText: 'Ready to Launch',
      isFeatured: true,
      registered: false,
      currentRound: 1, // 1: Quarterfinals, 2: Semifinals, 3: Grand Finals
      bracket: null,
      winner: null
    },
    {
      id: 'tourn_neon_masters',
      name: 'NEON OPEN MASTERS',
      format: '8-Player Bracket Knockout',
      maxPlayers: 8,
      entryFee: 250,
      prizePool: 1800,
      status: 'OPEN',
      startTimeText: 'Starts soon',
      isFeatured: false,
      registered: false,
      currentRound: 1,
      bracket: null,
      winner: null
    },
    {
      id: 'tourn_grand_apex',
      name: 'GRAND APEX SHOWDOWN',
      format: '8-Player High Stakes',
      maxPlayers: 8,
      entryFee: 500,
      prizePool: 3600,
      status: 'OPEN',
      startTimeText: 'Starts tonight',
      isFeatured: false,
      registered: false,
      currentRound: 1,
      bracket: null,
      winner: null
    }
  ],

  // Competitive Bot Roster for Sandbox Simulation
  BOT_PROFILES: [
    { name: 'ZeroLag', avatar: '🌐', rank: 'Grandmaster', elo: 2180, streak: 12, winRate: 82, playstyle: 'COUNTER' },
    { name: 'GlitchReaper', avatar: '💀', rank: 'Challenger', elo: 2350, streak: 9, winRate: 79, playstyle: 'AGGRESSIVE' },
    { name: 'NeonValkyrie', avatar: '⚡', rank: 'Master', elo: 1920, streak: 7, winRate: 74, playstyle: 'UNPREDICTABLE' },
    { name: 'CyberSamurai', avatar: '⚔️', rank: 'Diamond I', elo: 1740, streak: 4, winRate: 68, playstyle: 'PATTERN' },
    { name: 'HyperNova', avatar: '💥', rank: 'Diamond I', elo: 1650, streak: 5, winRate: 66, playstyle: 'AGGRESSIVE' },
    { name: 'KryptonX', avatar: '🤖', rank: 'Platinum II', elo: 1480, streak: 2, winRate: 59, playstyle: 'COUNTER' },
    { name: 'PixelGhost', avatar: '👻', rank: 'Platinum II', elo: 1420, streak: 3, winRate: 55, playstyle: 'UNPREDICTABLE' },
    { name: 'ShadowByte', avatar: '👾', rank: 'Gold I', elo: 1310, streak: 1, winRate: 52, playstyle: 'PATTERN' },
    { name: 'AegisGuard', avatar: '🛡️', rank: 'Gold I', elo: 1250, streak: 2, winRate: 50, playstyle: 'DEFENSIVE' },
    { name: 'VoidWalker', avatar: '🔮', rank: 'Silver I', elo: 1120, streak: 0, winRate: 48, playstyle: 'RANDOM' }
  ]
};
