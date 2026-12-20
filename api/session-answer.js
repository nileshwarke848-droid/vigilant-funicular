import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';
import { applyAnswers } from '../serverlib/grading.js';

/* Single-answer grading used by Survival mode: one strike and the run ends. */
export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const { sessionId, questionId, answer, timeMs } = req.body || {};
    const qid = Number(questionId);
    if (!sessionId || !Number.isFinite(qid)) return bad(res, 'sessionId and questionId are required.');

    const { data: session, error } = await supabase
      .from('practice_sessions')
      .select('*')
      .eq('id', sessionId)
      .maybeSingle();
    if (error) throw error;
    if (!session || session.user_id !== user.id) return bad(res, 'Session not found.', 404);
    if (session.status === 'completed') return res.status(409).json({ error: 'Run already finished.' });

    const ids = Array.isArray(session.question_ids) ? session.question_ids : [];
    if (!ids.includes(qid)) return bad(res, 'That question is not part of this run.');

    const out = await applyAnswers({
      userId: user.id,
      session,
      answers: [{ questionId: qid, answer: String(answer ?? ''), timeMs: Number(timeMs) || 0 }],
      mode: 'survival',
    });
    const result = out.results[0] || null;

    return res.status(200).json({
      correct: Boolean(result?.correct),
      result,
      stage: out.correct,
      finished: out.finished || (result ? !result.correct : true),
      xp: out.xp,
      achievements: out.achievements,
    });
  } catch (err) {
    return fail(res, err);
  }
}
