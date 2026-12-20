import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';
import { DIFFICULTIES } from '../serverlib/game.js';

const QTYPES = ['single', 'multi', 'numerical', 'boolean'];

function validate(body) {
  const errors = [];
  const prompt = String(body.prompt || '').trim();
  if (prompt.length < 8) errors.push('Question text is too short.');
  if (!QTYPES.includes(body.qtype)) errors.push('Invalid question type.');
  if (!DIFFICULTIES.includes(body.difficulty)) errors.push('Invalid difficulty.');
  if (!body.answer || String(body.answer).trim() === '') errors.push('Answer is required.');
  if (!Number(body.chapter_id) || !Number(body.topic_id)) errors.push('Chapter and topic are required.');
  if (body.qtype === 'single' || body.qtype === 'multi') {
    const opts = Array.isArray(body.options) ? body.options : [];
    if (opts.length < 2) errors.push('Provide at least two options.');
    if (opts.some((o) => !o || !o.key || !o.text)) errors.push('Every option needs a key and text.');
  }
  return errors;
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const { data: me } = await supabase.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
    const isAdmin = Boolean(me?.is_admin);

    if (req.method === 'GET') {
      const { status, chapter_id, difficulty, scope } = req.query || {};
      // Public listing never leaks answers. Admins get full rows for review.
      let q = supabase
        .from('questions')
        .select('*, topics(title), chapters(title)', { count: 'exact' })
        .order('id', { ascending: false })
        .limit(200);
      if (!isAdmin) q = q.eq('status', 'published');
      if (status && isAdmin) q = q.eq('status', status);
      if (chapter_id) q = q.eq('chapter_id', chapter_id);
      if (difficulty) q = q.eq('difficulty', difficulty);
      const { data, error, count } = await q;
      if (error) throw error;
      const rows = (data || []).map((r) => {
        if (isAdmin && scope === 'review') return r;
        const { answer, explanation, steps, ...safe } = r;
        return safe;
      });
      return res.status(200).json({ questions: rows, count: count || 0 });
    }

    if (!isAdmin) return bad(res, 'Admin access required.', 403);

    if (req.method === 'POST') {
      const body = req.body || {};
      const errors = validate(body);
      if (errors.length) return bad(res, errors[0]);
      const { data, error } = await supabase
        .from('questions')
        .insert({
          chapter_id: Number(body.chapter_id),
          topic_id: Number(body.topic_id),
          difficulty: body.difficulty,
          qtype: body.qtype,
          marks: Number(body.marks) || 4,
          prompt: String(body.prompt).trim(),
          notation: body.notation ? String(body.notation) : null,
          options: Array.isArray(body.options) ? body.options : null,
          answer: String(body.answer).trim(),
          tolerance: body.tolerance === undefined ? 0.001 : Number(body.tolerance),
          explanation: body.explanation ? String(body.explanation) : null,
          steps: Array.isArray(body.steps) ? body.steps : null,
          mistake_tag: body.mistake_tag ? String(body.mistake_tag) : null,
          status: ['draft', 'published', 'archived'].includes(body.status) ? body.status : 'draft',
          created_by: user.id,
        })
        .select('*')
        .single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      const body = req.body || {};
      const id = Number(body.id);
      if (!id) return bad(res, 'Question id is required.');
      const allowed = [
        'chapter_id',
        'topic_id',
        'difficulty',
        'qtype',
        'marks',
        'prompt',
        'notation',
        'options',
        'answer',
        'tolerance',
        'explanation',
        'steps',
        'mistake_tag',
        'status',
      ];
      const patch = {};
      for (const k of allowed) if (body[k] !== undefined) patch[k] = body[k];
      if (patch.status && !['draft', 'published', 'archived'].includes(patch.status)) {
        return bad(res, 'Invalid status.');
      }
      const { data, error } = await supabase
        .from('questions')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const id = Number(req.body?.id);
      if (!id) return bad(res, 'Question id is required.');
      const { error } = await supabase.from('questions').delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return fail(res, err);
  }
}
