import supabase from './db-client.js';
import { cors, requireUser, fail } from '../serverlib/http.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

    const [{ data: defs }, { data: mine }] = await Promise.all([
      supabase.from('achievements').select('*').order('id', { ascending: true }),
      supabase
        .from('user_achievements')
        .select('achievement_id, earned_at')
        .eq('user_id', user.id),
    ]);

    const earned = new Map((mine || []).map((m) => [m.achievement_id, m.earned_at]));
    return res.status(200).json({
      achievements: (defs || []).map((d) => ({
        id: d.id,
        code: d.code,
        name: d.name,
        description: d.description,
        icon: d.icon,
        rule: d.rule,
        earnedAt: earned.get(d.id) || null,
      })),
    });
  } catch (err) {
    return fail(res, err);
  }
}
