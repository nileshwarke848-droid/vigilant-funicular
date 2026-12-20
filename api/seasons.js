import supabase from './db-client.js';
import { cors, requireUser, fail } from '../serverlib/http.js';
import { tierFor } from '../serverlib/game.js';

function quarterFor(now = new Date()) {
  const year = now.getUTCFullYear();
  const quarter = Math.floor(now.getUTCMonth() / 3) + 1;
  const startMonth = (quarter - 1) * 3;
  return {
    slug: `${year}-Q${quarter}`,
    title: `${year} Season ${quarter}`,
    startsAt: new Date(Date.UTC(year, startMonth, 1)).toISOString(),
    endsAt: new Date(Date.UTC(year, startMonth + 3, 1)).toISOString(),
  };
}

async function ensureCurrentSeason(now) {
  const current = quarterFor(now);
  const nextDate = new Date(current.endsAt);
  const next = quarterFor(nextDate);
  const { error } = await supabase.from('seasons').upsert([
    { slug: current.slug, title: current.title, starts_at: current.startsAt, ends_at: current.endsAt, status: 'active' },
    { slug: next.slug, title: next.title, starts_at: next.startsAt, ends_at: next.endsAt, status: 'upcoming' },
  ], { onConflict: 'slug', ignoreDuplicates: true });
  if (error) throw error;
  const { error: activeError } = await supabase.from('seasons').update({ status: 'active' }).eq('slug', current.slug).neq('status', 'active');
  if (activeError) throw activeError;
}

async function finalizeSeason(season) {
  const startKey = season.starts_at.slice(0, 10);
  const endKey = new Date(new Date(season.ends_at).getTime() - 1).toISOString().slice(0, 10);
  const stats = [];
  for (let page = 0; page < 100; page += 1) {
    const { data, error } = await supabase.from('weekly_stats').select('user_id,week_key,xp').gte('week_key', startKey).lte('week_key', endKey).range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    stats.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  const totals = new Map();
  for (const row of stats) totals.set(row.user_id, (totals.get(row.user_id) || 0) + (row.xp || 0));
  const ids = [...totals.keys()];
  const { data: profiles, error: profileError } = ids.length
    ? await supabase.from('profiles').select('id,rating').in('id', ids)
    : { data: [], error: null };
  if (profileError) throw profileError;
  const ratingById = new Map((profiles || []).map((profile) => [profile.id, profile.rating || 0]));
  const ranking = ids.map((id) => ({ id, points: totals.get(id), rating: ratingById.get(id) || 0 }))
    .sort((a, b) => b.points - a.points || b.rating - a.rating || a.id.localeCompare(b.id));
  if (ranking.length) {
    const results = ranking.map((row, index) => ({
      season_id: season.id,
      user_id: row.id,
      final_rating: row.rating,
      weekly_points: Math.round(row.points),
      final_rank: index + 1,
      league: tierFor(row.rating).name,
    }));
    for (let page = 0; page < results.length; page += 500) {
      const { error } = await supabase.from('season_results').upsert(results.slice(page, page + 500), { onConflict: 'season_id,user_id' });
      if (error) throw error;
    }
  }
  const { error } = await supabase.from('seasons').update({ status: 'completed' }).eq('id', season.id);
  if (error) throw error;
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const now = new Date();
    await ensureCurrentSeason(now);
    const { data: seasons, error } = await supabase.from('seasons').select('id,slug,title,starts_at,ends_at,status').order('starts_at', { ascending: false }).limit(12);
    if (error) throw error;
    for (const season of seasons || []) {
      if (Date.parse(season.ends_at) <= now.getTime() && season.status !== 'completed') await finalizeSeason(season);
    }
    const { data: refreshed, error: refreshedError } = await supabase.from('seasons').select('id,slug,title,starts_at,ends_at,status').order('starts_at', { ascending: false }).limit(12);
    if (refreshedError) throw refreshedError;
    const current = (refreshed || []).find((season) => season.status === 'active');
    const completed = (refreshed || []).filter((season) => season.status === 'completed');
    const history = [];
    for (const season of completed.slice(0, 4)) {
      const { data: results, error: resultError } = await supabase.from('season_results').select('final_rank,final_rating,weekly_points,profiles(gamer_tag,avatar)').eq('season_id', season.id).order('final_rank').limit(10);
      if (resultError) throw resultError;
      history.push({ ...season, standings: (results || []).map((row) => ({ position: row.final_rank, gamerTag: row.profiles?.gamer_tag, avatar: row.profiles?.avatar, rating: row.final_rating, points: row.weekly_points })) });
    }
    let currentStandings = [];
    if (current) {
      const { data: stats, error: statsError } = await supabase.from('weekly_stats').select('user_id,week_key,xp').gte('week_key', current.starts_at.slice(0, 10)).lte('week_key', now.toISOString().slice(0, 10)).order('week_key');
      if (statsError) throw statsError;
      const sums = new Map();
      for (const row of stats || []) sums.set(row.user_id, (sums.get(row.user_id) || 0) + (row.xp || 0));
      const ids = [...sums.keys()];
      const { data: profiles, error: profilesError } = ids.length
        ? await supabase.from('profiles').select('id,gamer_tag,avatar,rating').in('id', ids)
        : { data: [], error: null };
      if (profilesError) throw profilesError;
      currentStandings = (profiles || []).map((profile) => ({ ...profile, points: sums.get(profile.id) || 0 }))
        .sort((a, b) => b.points - a.points || b.rating - a.rating || a.id.localeCompare(b.id))
        .slice(0, 50)
        .map((row, index) => ({ position: index + 1, gamerTag: row.gamer_tag, avatar: row.avatar, rating: row.rating, points: row.points }));
    }
    return res.status(200).json({ current: current ? { ...current, standings: currentStandings } : null, history });
  } catch (error) {
    return fail(res, error);
  }
}
