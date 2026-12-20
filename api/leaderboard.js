import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';
import { istWeekKey, tierFor } from '../serverlib/game.js';
import { weeklySkillBoard } from '../serverlib/weekly-score.js';

const SAFE = 'id, gamer_tag, avatar, rating, xp, level, attempts, correct_answers, created_at';
const PAGE_SIZE = 25;

function decorate(row, index, offset) {
  return {
    position: offset + index + 1,
    id: row.id,
    gamerTag: row.gamer_tag,
    avatar: row.avatar,
    rating: row.rating,
    xp: row.xp,
    level: row.level,
    tier: tierFor(row.rating),
    keyStat: row.keyStat ?? row.rating,
    weekly: row.weekly,
  };
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

    const type = String(req.query?.type || 'global');
    const page = Math.max(1, Number(req.query?.page) || 1);
    const chapterId = Number(req.query?.chapterId) || null;
    const offset = (page - 1) * PAGE_SIZE;

    // Public boards (global, weekly, chapter) expose privacy-safe fields only.
    // The friends board needs a session to resolve the viewer's friendships.
    const user = type === 'friends' ? await requireUser(req, res) : null;
    if (type === 'friends' && !user) return;

    let rows = [];
    let total = 0;

    if (type === 'weekly') {
      const ranked = await weeklySkillBoard(istWeekKey());
      total = ranked.length;
      rows = ranked.slice(offset, offset + PAGE_SIZE);
    } else if (type === 'chapter') {
      if (!chapterId) return bad(res, 'chapterId is required.');
      const { data, error, count } = await supabase
        .from('chapter_stats')
        .select(`attempts, correct, xp, profiles(${SAFE})`, { count: 'exact' })
        .eq('chapter_id', chapterId)
        .order('correct', { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) throw error;
      total = count || 0;
      rows = (data || []).map((r) => ({
        ...r.profiles,
        keyStat: r.correct,
        chapter: { attempts: r.attempts, correct: r.correct, xp: r.xp },
      }));
    } else if (type === 'friends') {
      const { data: links } = await supabase
        .from('friendships')
        .select('requester_id, addressee_id')
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
        .eq('status', 'accepted');
      const ids = [
        user.id,
        ...(links || []).map((f) => (f.requester_id === user.id ? f.addressee_id : f.requester_id)),
      ];
      const { data } = await supabase
        .from('profiles')
        .select(SAFE)
        .in('id', ids)
        .order('rating', { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
      total = ids.length;
      rows = data || [];
    } else {
      const { data, error, count } = await supabase
        .from('profiles')
        .select(SAFE, { count: 'exact' })
        .order('rating', { ascending: false })
        .order('xp', { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) throw error;
      total = count || 0;
      rows = data || [];
    }

    return res.status(200).json({
      type,
      page,
      pageSize: PAGE_SIZE,
      total,
      entries: rows.map((r, i) => decorate(r, i, offset)),
    });
  } catch (err) {
    return fail(res, err);
  }
}
