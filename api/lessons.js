import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';
import { awardXp } from '../serverlib/game.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      const { id, topicId, chapterId } = req.query || {};
      let q = supabase.from('lessons').select('*, topics(title, summary), chapters(title, slug)').order('sort_order', { ascending: true });
      if (id) q = q.eq('id', id);
      if (topicId) q = q.eq('topic_id', topicId);
      if (chapterId) q = q.eq('chapter_id', chapterId);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(id ? data[0] || null : { lessons: data || [] });
    }

    if (req.method === 'POST') {
      const user = await requireUser(req, res);
      if (!user) return;
      const { lessonId } = req.body || {};
      const id = Number(lessonId);
      if (!id) return bad(res, 'lessonId is required.');

      const { data: lesson } = await supabase
        .from('lessons')
        .select('id')
        .eq('id', id)
        .maybeSingle();
      if (!lesson) return bad(res, 'Lesson not found.', 404);

      const { data: already } = await supabase
        .from('xp_transactions')
        .select('id')
        .eq('user_id', user.id)
        .eq('reason', 'lesson')
        .eq('ref_id', String(id))
        .maybeSingle();
      if (already) return res.status(200).json({ xp: 0, alreadyRead: true });

      const xp = await awardXp(user.id, 25, 'lesson', id);
      return res.status(200).json({ xp });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return fail(res, err);
  }
}
