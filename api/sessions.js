import { randomUUID } from 'node:crypto';
import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';
import { loadPool, recentQuestionIds, buildSet, buildSurvivalSet, buildAdaptiveSet } from '../serverlib/grading.js';
import { publicQuestion, gradeAnswer } from '../serverlib/game.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method === 'GET') {
      const single = req.query?.id;
      if (single) {
        const { data: session, error } = await supabase
          .from('practice_sessions')
          .select('*')
          .eq('id', single)
          .maybeSingle();
        if (error) throw error;
        if (!session || session.user_id !== user.id) return bad(res, 'Session not found.', 404);
        const ids = Array.isArray(session.question_ids) ? session.question_ids : [];
        const { data: questions } = await supabase
          .from('questions')
          .select('*')
          .in('id', ids);
        const { data: attempts } = await supabase
          .from('attempts')
          .select('*')
          .eq('session_id', single);
        const byId = new Map((questions || []).map((q) => [q.id, q]));
        return res.status(200).json({
          session,
          questions: ids.map((id) => byId.get(id)).filter(Boolean).map(publicQuestion),
          review: (attempts || []).map((a) => ({
            ...a,
            question: byId.get(a.question_id) || null,
          })),
        });
      }
      const limit = Math.min(50, Math.max(1, Number(req.query?.limit) || 10));
      const { data, error } = await supabase
        .from('practice_sessions')
        .select('*')
        .eq('user_id', user.id)
        .order('started_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return res.status(200).json({ sessions: data || [] });
    }

    if (req.method === 'POST') {
      const { mode, chapterId, topicId, difficulty, count } = req.body || {};
      const validModes = ['practice', 'ranked', 'survival'];
      if (!validModes.includes(mode)) return bad(res, 'Unknown practice mode.');
      const n = Math.min(30, Math.max(1, Number(count) || 10));

      if (difficulty === 'adaptive' && mode !== 'practice') return bad(res, 'Adaptive difficulty is available in Practice mode.');
      const pool = await loadPool({
        chapterId: chapterId ? Number(chapterId) : null,
        topicId: topicId ? Number(topicId) : null,
        difficulty: difficulty && !['mixed', 'adaptive'].includes(difficulty) ? difficulty : null,
      });
      if (!pool.length) {
        return res.status(200).json({
          empty: true,
          message: 'No published questions match those filters yet. Try another chapter or difficulty.',
        });
      }

      const recent = await recentQuestionIds(user.id);
      let mastery = null;
      if (difficulty === 'adaptive') {
        let masteryQuery = supabase.from('topic_mastery').select('mastery,attempts').eq('user_id', user.id);
        if (topicId) masteryQuery = masteryQuery.eq('topic_id', Number(topicId));
        else if (chapterId) masteryQuery = masteryQuery.eq('chapter_id', Number(chapterId));
        const { data: masteryRows, error: masteryError } = await masteryQuery;
        if (masteryError) throw masteryError;
        if (masteryRows?.length) {
          const weight = masteryRows.reduce((sum, row) => sum + Math.max(1, row.attempts || 0), 0);
          mastery = masteryRows.reduce((sum, row) => sum + Number(row.mastery || 0) * Math.max(1, row.attempts || 0), 0) / weight;
        }
      }
      const picked = mode === 'survival'
        ? buildSurvivalSet(pool, Math.max(n, 20))
        : difficulty === 'adaptive'
          ? buildAdaptiveSet(pool, n, recent, mastery)
          : buildSet(pool, n, difficulty === 'mixed' ? 'mixed' : difficulty, recent);
      if (!picked.length) return bad(res, 'Could not build a question set.');

      const sessionId = randomUUID();
      const { data: session, error } = await supabase
        .from('practice_sessions')
        .insert({
          id: sessionId,
          user_id: user.id,
          mode,
          chapter_id: chapterId ? Number(chapterId) : null,
          topic_id: topicId ? Number(topicId) : null,
          difficulty: difficulty || 'mixed',
          question_ids: picked.map((q) => q.id),
          question_count: picked.length,
          duration_sec: mode === 'ranked' ? 480 : mode === 'survival' ? 600 : 900,
          started_at: new Date().toISOString(),
        })
        .select('*')
        .single();
      if (error) throw error;

      return res.status(201).json({ session, questions: picked.map(publicQuestion) });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return fail(res, err);
  }
}
