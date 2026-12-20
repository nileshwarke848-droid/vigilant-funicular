import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';
import { applyAnswers } from '../serverlib/grading.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const { sessionId, answers } = req.body || {};
    if (!sessionId) return bad(res, 'sessionId is required.');
    if (!Array.isArray(answers)) return bad(res, 'answers must be an array.');

    const { data: session, error } = await supabase
      .from('practice_sessions')
      .select('*')
      .eq('id', sessionId)
      .maybeSingle();
    if (error) throw error;
    if (!session || session.user_id !== user.id) return bad(res, 'Session not found.', 404);
    if (session.status === 'completed') {
      return res.status(409).json({ error: 'This session is already submitted.', session });
    }

    const payload = answers
      .map((a) => ({
        questionId: Number(a?.questionId),
        answer: String(a?.answer ?? ''),
        timeMs: Number(a?.timeMs) || 0,
      }))
      .filter((a) => Number.isFinite(a.questionId));
    if (session.mode === 'daily') {
      const expected = Array.isArray(session.question_ids) ? session.question_ids : [];
      const submitted = new Set(payload.map((answer) => answer.questionId));
      if (payload.length !== expected.length || submitted.size !== expected.length || expected.some((id) => !submitted.has(id))) {
        return bad(res, 'Submit every question in today’s challenge together.');
      }
    }

    const out = await applyAnswers({
      userId: user.id,
      session,
      answers: payload,
      mode: session.mode,
    });
    return res.status(200).json(out);
  } catch (err) {
    return fail(res, err);
  }
}
