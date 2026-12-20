import supabase from './db-client.js';
import { cors, requireUser, fail } from '../serverlib/http.js';
import { istWeekKey } from '../serverlib/game.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const weekKey = istWeekKey();
    const { data, error } = await supabase
      .from('team_weekly_stats')
      .select('team_id,week_key,points,qualified_members,teams(id,name,tag,description)')
      .eq('week_key', weekKey)
      .order('points', { ascending: false })
      .limit(30);
    if (error) throw error;
    return res.status(200).json({ weekKey, standings: (data || []).map((row, index) => ({ position: index + 1, ...row.teams, points: row.points, qualifiedMembers: row.qualified_members })) });
  } catch (error) {
    return fail(res, error);
  }
}
