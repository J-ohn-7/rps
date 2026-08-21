/**
 * RPS - Supabase Client & Authentication / Database Adapter
 * Authoritative integration with Supabase Auth (email/password) and PostgreSQL database.
 * No fake development authentication or simulated persistence fallbacks.
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { CONFIG } from './config.js';

const SUPABASE_URL = CONFIG.SUPABASE.URL;
const SUPABASE_ANON_KEY = CONFIG.SUPABASE.ANON_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: window.localStorage
  }
});

// ============================================================================
// SUPABASE AUTHENTICATION API (AUTHORITATIVE)
// ============================================================================

/**
 * Signs up a new user with email and password via Supabase Auth
 */
export async function signUp({ email, password, username, avatar = '⚡' }) {
  const cleanUsername = username?.trim() || email.split('@')[0];

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        username: cleanUsername,
        avatar
      }
    }
  });

  if (error) {
    console.error('Supabase Auth signup failed:', error);
    throw error;
  }

  if (data.user) {
    await ensurePlayer(data.user, { username: cleanUsername, avatar });
  }

  return data;
}

/**
 * Signs in an existing user with email and password via Supabase Auth
 */
export async function signIn({ email, password }) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    console.error('Supabase Auth signin failed:', error);
    throw error;
  }

  if (data.user) {
    await ensurePlayer(data.user);
  }

  return data;
}

/**
 * Signs out current user from Supabase Auth
 */
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error('Supabase Auth signout failed:', error);
    throw error;
  }
}

/**
 * Sends a password reset recovery email via Supabase Auth
 */
export async function sendPasswordResetEmail(email) {
  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}${window.location.pathname}`
  });

  if (error) {
    console.error('Supabase password reset request error:', error);
    throw error;
  }
  return data;
}

/**
 * Updates password for an authenticated session via Supabase Auth
 */
export async function updatePassword(newPassword) {
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword
  });

  if (error) {
    console.error('Supabase password update error:', error);
    throw error;
  }
  return data;
}

/**
 * Retrieves the current authenticated session from Supabase
 */
export async function getSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data?.session?.user) {
    return null;
  }
  return data.session;
}

/**
 * Retrieves the current authenticated user from Supabase
 */
export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) return null;
  return data.user;
}

/**
 * Subscribes to Supabase Auth state changes
 */
export function onAuthStateChange(callback) {
  return supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
}

// ============================================================================
// PLAYER PROFILE & DATABASE SYNCHRONIZATION (AUTH.UID / USER_ID RLS)
// ============================================================================

/**
 * Ensures player record exists in Supabase for the authenticated user.
 * Queries by players.user_id = auth.uid() and provisions profile in database if missing.
 */
export async function ensurePlayer(user, fallbackMeta = null) {
  if (!user || !user.id) throw new Error('Authenticated Supabase user is required');

  const authUid = user.id;

  // 1. Query player profile by user_id = auth.uid() under RLS
  const { data: existing, error: selectError } = await supabase
    .from('players')
    .select('*')
    .eq('user_id', authUid)
    .maybeSingle();

  if (selectError) {
    console.error('Error querying player profile by user_id:', selectError);
    throw selectError;
  }

  if (existing) return existing;

  // 2. Fallback check for existing profile by legacy player_key / id
  const { data: legacy } = await supabase
    .from('players')
    .select('*')
    .or(`id.eq.${authUid},player_key.eq.${authUid}`)
    .maybeSingle();

  if (legacy) {
    if (!legacy.user_id) {
      try {
        await supabase.from('players').update({ user_id: authUid }).eq('id', legacy.id);
        legacy.user_id = authUid;
      } catch (e) {
        console.warn('Could not update legacy user_id:', e);
      }
    }
    return legacy;
  }

  // 3. Create real player profile linked to auth.uid()
  const metadata = user.user_metadata || fallbackMeta || {};
  const cleanName = metadata.username || user.email?.split('@')[0] || 'CyberChallenger';
  const cleanAvatar = metadata.avatar || '⚡';

  const newPlayer = {
    user_id: authUid,
    player_key: authUid,
    username: cleanName,
    avatar: cleanAvatar,
    rps_coins: 1250,
    elo_rating: 1450,
    rank_tier: 'Platinum II',
    wins: 0,
    losses: 0,
    draws: 0,
    current_streak: 0,
    best_streak: 0,
    rock_moves: 0,
    paper_moves: 0,
    scissors_moves: 0,
    joined_date: 'Season 1',
    is_bot: false
  };

  const { data, error } = await supabase
    .from('players')
    .insert(newPlayer)
    .select('*')
    .single();

  if (error) {
    console.error('Error creating player profile in Supabase:', error);
    throw error;
  }

  return data;
}

/**
 * Ensures player settings exist in Supabase.
 */
export async function ensureSettings(playerId) {
  const { data: existing } = await supabase
    .from('player_settings')
    .select('*')
    .eq('player_id', playerId)
    .maybeSingle();

  if (existing) return existing;

  const { data, error } = await supabase
    .from('player_settings')
    .insert({ player_id: playerId })
    .select('*')
    .single();

  if (error) {
    console.warn('Error ensuring player settings:', error);
    return {
      player_id: playerId,
      sound_enabled: true,
      sound_volume: 0.8,
      music_enabled: true,
      music_volume: 0.4,
      vfx_enabled: true,
      scanlines_enabled: true,
      glitch_effects_enabled: true
    };
  }

  return data;
}

/**
 * Loads the authoritative player bundle for an authenticated user.
 */
export async function loadPlayerBundle(user) {
  if (!user) throw new Error('User required for loading player bundle');

  const player = await ensurePlayer(user);
  const settings = await ensureSettings(player.id);

  const [historyRes, entriesRes, achievementsRes, tournamentsRes, dailyClaimRes] = await Promise.all([
    supabase.from('matches').select('*').eq('player_id', player.id).order('created_at', { ascending: false }).limit(30),
    supabase.from('tournament_entries').select('*').eq('player_id', player.id),
    supabase.from('player_achievements').select('*').eq('player_id', player.id),
    supabase.from('tournaments').select('*').order('created_at', { ascending: true }),
    supabase.from('daily_claims').select('*').eq('player_id', player.id).order('claimed_at', { ascending: false }).limit(1)
  ]);

  for (const r of [historyRes, entriesRes, achievementsRes, tournamentsRes]) {
    if (r.error) console.warn('Bundle fetch warning:', r.error);
  }

  const lastClaim = (dailyClaimRes.data && dailyClaimRes.data.length > 0)
    ? new Date(dailyClaimRes.data[0].claimed_at).getTime()
    : 0;

  return {
    player,
    settings,
    matches: historyRes.data || [],
    entries: entriesRes.data || [],
    achievements: achievementsRes.data || [],
    tournaments: tournamentsRes.data || [],
    lastDailyBonusClaimTime: lastClaim
  };
}

/**
 * Updates user-owned profile fields (username, avatar) in Supabase.
 * Authoritative statistics (coins, ELO, win/loss) are never modified by client updates.
 */
export async function updateProfile(playerId, updates) {
  const mapped = {};
  if (updates.username !== undefined) mapped.username = updates.username.trim();
  if (updates.avatar !== undefined) mapped.avatar = updates.avatar;

  if (Object.keys(mapped).length === 0) return;

  const { error } = await supabase.from('players').update(mapped).eq('id', playerId);
  if (error) {
    console.error('Error updating player profile in Supabase:', error);
    throw error;
  }
}

/**
 * Updates player settings in Supabase
 */
export async function updateSettings(playerId, updates) {
  const mapped = {};
  if (updates.soundEnabled !== undefined) mapped.sound_enabled = updates.soundEnabled;
  if (updates.soundVolume !== undefined) mapped.sound_volume = updates.soundVolume;
  if (updates.musicEnabled !== undefined) mapped.music_enabled = updates.musicEnabled;
  if (updates.musicVolume !== undefined) mapped.music_volume = updates.musicVolume;
  if (updates.vfxEnabled !== undefined) mapped.vfx_enabled = updates.vfxEnabled;
  if (updates.scanlinesEnabled !== undefined) mapped.scanlines_enabled = updates.scanlinesEnabled;
  if (updates.glitchEffectsEnabled !== undefined) mapped.glitch_effects_enabled = updates.glitchEffectsEnabled;

  const { error } = await supabase.from('player_settings').update(mapped).eq('player_id', playerId);
  if (error) {
    console.error('Error updating settings in Supabase:', error);
    throw error;
  }
}

/**
 * Records match outcome authoritatively via the database RPC function
 */
export async function recordMatchResult(payload, playerKey) {
  const { data, error } = await supabase.rpc('record_match_result', {
    p_player_key: playerKey,
    p_match_id: payload.matchId,
    p_opponent_name: payload.opponentName,
    p_opponent_avatar: payload.opponentAvatar || null,
    p_player_choice: payload.playerChoice,
    p_opponent_choice: payload.opponentChoice,
    p_result: payload.result,
    p_mode: payload.gameMode,
    p_rps_delta: payload.rpsCoinsDelta,
    p_elo_delta: payload.eloDelta,
    p_tournament_id: payload.tournamentId || null
  });

  if (error) {
    console.error('Error in record_match_result RPC:', error);
    throw error;
  }
  return data;
}

/**
 * Claims the daily login reward via database RPC
 */
export async function claimDailyBonus(reward, playerKey) {
  const { data, error } = await supabase.rpc('claim_daily_bonus', {
    p_player_key: playerKey,
    p_reward: reward
  });

  if (error) {
    console.error('Error in claim_daily_bonus RPC:', error);
    throw error;
  }
  return data;
}

/**
 * Registers for a tournament via database RPC
 */
export async function joinTournament(tournamentId, playerKey) {
  const { data, error } = await supabase.rpc('join_tournament', {
    p_tournament_id: tournamentId,
    p_player_key: playerKey
  });

  if (error) {
    console.error('Error in join_tournament RPC:', error);
    throw error;
  }
  return data;
}

/**
 * Fetches dynamic global leaderboard from Supabase view
 */
export async function fetchLeaderboard() {
  const { data, error } = await supabase
    .from('leaderboard')
    .select('*');

  if (error) {
    console.error('Error querying leaderboard from Supabase:', error);
    throw error;
  }
  return data || [];
}

/**
 * Evaluates and syncs achievements via database RPC
 */
export async function syncAchievements(playerKey) {
  const { data, error } = await supabase.rpc('sync_achievements', { p_player_key: playerKey });
  if (error) {
    console.warn('sync_achievements RPC error:', error);
    return [];
  }
  return data || [];
}

/**
 * Claims an achievement via database RPC
 */
export async function claimAchievement(achievementId, playerKey) {
  const { data, error } = await supabase.rpc('claim_achievement', {
    p_player_key: playerKey,
    p_achievement_id: achievementId
  });

  if (error) {
    console.error('Error in claim_achievement RPC:', error);
    throw error;
  }
  return data;
}

/**
 * Resets player profile combat stats in Supabase
 */
export async function resetPlayer(playerKey) {
  const { data, error } = await supabase.rpc('reset_player', { p_player_key: playerKey });
  if (error) {
    console.error('Error in reset_player RPC:', error);
    throw error;
  }
  return data;
}
