import supabase from './db-client.js';
import { cors, requireUser, fail } from '../serverlib/http.js';
import { istWeekKey, tierFor, TIERS } from '../serverlib/game.js';
import { weeklySkillBoard } from '../serverlib/weekly-score.js';

const divisions = { I: 1, II: 2, III: 3, '': 1 };
const roman = { 1: 'I', 2: 'II', 3: 'III' };

function previousWeek(key) {
  const date = new Date(`${key}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - 7);
  return date.toISOString().slice(0, 10);
}

function move(state, direction) {
  const tierIndex = Math.max(0, TIERS.findIndex((tier) => tier.name === state.league));
  if (direction === 'up') {
    if (state.division > 1) return { ...state, division: state.division - 1 };
    if (tierIndex < TIERS.length - 1) return { league: TIERS[tierIndex + 1].name, division: 3 };
  } else if (direction === 'down') {
    if (state.division < 3) return { ...state, division: state.division + 1 };
    if (tierIndex > 0) return { league: TIERS[tierIndex - 1].name, division: 1 };
  }
  return state;
}

async function rollWeek(currentWeek) {
  const { data: current, error: readError } = await supabase
    .from('league_rollovers')
    .select('week_key,status')
    .eq('week_key', currentWeek)
    .maybeSingle();
  if (readError) throw readError;
  if (current?.status === 'completed' || current?.status === 'processing') return;

  if (current?.status === 'failed') {
    const { error } = await supabase.from('league_rollovers').update({ status: 'processing', error: null }).eq('week_key', currentWeek);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('league_rollovers').insert({ week_key: currentWeek, status: 'processing' });
    if (error) {
      const { data: raced } = await supabase.from('league_rollovers').select('status').eq('week_key', currentWeek).maybeSingle();
      if (raced?.status === 'completed' || raced?.status === 'processing') return;
      throw error;
    }
  }

  try {
    const lastWeekBoard = await weeklySkillBoard(previousWeek(currentWeek));
    const ids = lastWeekBoard.map((row) => row.id);
    const { data: memberships, error: membershipError } = ids.length
      ? await supabase.from('league_memberships').select('*').in('user_id', ids)
      : { data: [], error: null };
    if (membershipError) throw membershipError;
    const byUser = new Map((memberships || []).map((membership) => [membership.user_id, membership]));
    const candidates = lastWeekBoard.map((player) => {
      const saved = byUser.get(player.id);
      const rank = tierFor(player.rating);
      return {
        player,
        league: saved?.league || rank.name,
        division: saved?.division || divisions[rank.division] || 3,
      };
    });
    const groups = new Map();
    for (const candidate of candidates) {
      const key = `${candidate.league}:${candidate.division}`;
      const group = groups.get(key) || [];
      group.push(candidate);
      groups.set(key, group);
    }
    const moves = new Map();
    for (const group of groups.values()) {
      group.sort((a, b) => b.player.skillScore - a.player.skillScore || b.player.rating - a.player.rating);
      if (group.length < 5) continue;
      const count = Math.max(1, Math.floor(group.length * 0.2));
      for (const item of group.slice(0, count)) moves.set(item.player.id, 'up');
      for (const item of group.slice(-count)) moves.set(item.player.id, 'down');
    }
    const updates = candidates.map(({ player, league, division }) => {
      const shifted = move({ league, division }, moves.get(player.id));
      return { user_id: player.id, league: shifted.league, division: shifted.division, week_key: currentWeek, points: 0, updated_at: new Date().toISOString() };
    });
    if (updates.length) {
      const { error } = await supabase.from('league_memberships').upsert(updates, { onConflict: 'user_id' });
      if (error) throw error;
    }
    const { error: completeError } = await supabase.from('league_rollovers').update({ status: 'completed', completed_at: new Date().toISOString() }).eq('week_key', currentWeek);
    if (completeError) throw completeError;
  } catch (error) {
    await supabase.from('league_rollovers').update({ status: 'failed', error: String(error?.message || 'Rollover failed').slice(0, 500) }).eq('week_key', currentWeek);
    throw error;
  }
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

    const weekKey = istWeekKey();
    await rollWeek(weekKey);
    const board = await weeklySkillBoard(weekKey);
    const { data: profile, error: profileError } = await supabase.from('profiles').select('rating').eq('id', user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile) return res.status(200).json({ enrolled: false, weekKey, message: 'Complete profile setup to enter a league.' });
    const { data: saved, error: savedError } = await supabase.from('league_memberships').select('*').eq('user_id', user.id).maybeSingle();
    if (savedError) throw savedError;
    const rank = tierFor(profile.rating);
    const initial = { user_id: user.id, league: rank.name, division: divisions[rank.division] || 3, week_key: weekKey, points: 0 };
    const membership = saved || initial;
    const myScore = board.find((row) => row.id === user.id)?.skillScore || 0;
    const { error: saveError } = await supabase.from('league_memberships').upsert({ ...membership, user_id: user.id, points: myScore, week_key: weekKey, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (saveError) throw saveError;

    const cohort = board
      .map((row) => ({ row, saved: row.id === user.id ? membership : null }))
      .filter(({ row }) => row.rating !== null)
      .map(({ row }) => ({ ...row, league: row.id === user.id ? membership.league : null, division: row.id === user.id ? membership.division : null }));
    const membershipIds = cohort.map((row) => row.id);
    const { data: allMemberships, error: allMembershipError } = membershipIds.length
      ? await supabase.from('league_memberships').select('user_id,league,division').in('user_id', membershipIds)
      : { data: [], error: null };
    if (allMembershipError) throw allMembershipError;
    const membershipsById = new Map((allMemberships || []).map((row) => [row.user_id, row]));
    const currentLeague = membership.league;
    const currentDivision = membership.division;
    const sameLeague = board.filter((row) => {
      const standing = membershipsById.get(row.id);
      const defaultRank = tierFor(row.rating);
      return (standing?.league || defaultRank.name) === currentLeague && (standing?.division || divisions[defaultRank.division] || 3) === currentDivision;
    });
    const myPosition = sameLeague.findIndex((row) => row.id === user.id) + 1;
    const cutoff = sameLeague.length >= 5 ? Math.max(1, Math.floor(sameLeague.length * 0.2)) : 0;
    const promotionZone = Boolean(cutoff && myPosition > 0 && myPosition <= cutoff);
    const demotionZone = Boolean(cutoff && myPosition > sameLeague.length - cutoff);
    return res.status(200).json({
      enrolled: true,
      weekKey,
      league: membership.league,
      division: roman[membership.division] || 'III',
      points: myScore,
      position: myPosition || null,
      cohortSize: sameLeague.length,
      promotionZone,
      demotionZone,
      requiresFiveQuestions: !board.some((row) => row.id === user.id),
      standings: sameLeague.slice(0, 10).map((row, index) => ({ position: index + 1, gamerTag: row.gamer_tag, avatar: row.avatar, skillScore: row.skillScore, rating: row.rating })),
    });
  } catch (error) {
    return fail(res, error);
  }
}
