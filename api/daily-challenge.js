import { createHash } from 'node:crypto';
import { randomUUID } from 'node:crypto';
import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';
import { istDayKey, publicQuestion } from '../serverlib/game.js';
import { loadPool } from '../serverlib/grading.js';

function seededOrder(rows, day) {
  return [...rows].sort((a, b) => {
    const ah = createHash('sha256').update(`${day}:${a.id}`).digest('hex');
    const bh = createHash('sha256').update(`${day}:${b.id}`).digest('hex');
    return ah.localeCompare(bh);
  });
}

async function ensureChallenge(day) {
  const { data: existing, error } = await supabase
    .from('daily_challenges')
    .select('challenge_day, question_ids')
    .eq('challenge_day', day)
    .maybeSingle();
  if (error) throw error;
  if (existing) return existing;

  const pool = await loadPool({});
  if (pool.length < 5) return null;
  const ids = seededOrder(pool, day).slice(0, 5).map((question) => question.id);
  const { error: insertError } = await supabase.from('daily_challenges').upsert(
    { challenge_day: day, question_ids: ids },
    { onConflict: 'challenge_day', ignoreDuplicates: true }
  );
  if (insertError) throw insertError;
  const { data: challenge, error: readError } = await supabase
    .from('daily_challenges')
    .select('challenge_day, question_ids')
    .eq('challenge_day', day)
    .single();
  if (readError) throw readError;
  return challenge;
}

async function getOrCreateEntry(userId, day, ids) {
  const { data: existing, error } = await supabase
    .from('practice_sessions')
    .select('*')
    .eq('user_id', userId)
    .eq('mode', 'daily')
    .eq('challenge_day', day)
    .maybeSingle();
  if (error) throw error;
  if (existing) return existing;

  const { data: created, error: createError } = await supabase
    .from('practice_sessions')
    .insert({
      id: randomUUID(),
      user_id: userId,
      mode: 'daily',
      challenge_day: day,
      difficulty: 'mixed',
      question_ids: ids,
      question_count: ids.length,
      duration_sec: 600,
      started_at: new Date().toISOString(),
    })
    .select('*')
    .single();
  if (!createError) return created;

  // A second request from the same student may win the unique-index race. Reuse it.
  const { data: raced, error: rereadError } = await supabase
    .from('practice_sessions')
    .select('*')
    .eq('user_id', userId)
    .eq('mode', 'daily')
    .eq('challenge_day', day)
    .maybeSingle();
  if (rereadError || !raced) throw createError;
  return raced;
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const day = istDayKey();
    const challenge = await ensureChallenge(day);
    if (!challenge) return res.status(200).json({ day, unavailable: true, message: 'The daily challenge is being prepared. Check back soon.' });
    const ids = Array.isArray(challenge.question_ids) ? challenge.question_ids.map(Number) : [];
    if (ids.length !== 5) return bad(res, 'Today’s challenge is temporarily unavailable.', 503);

    let entry = null;
    if (req.method === 'POST') entry = await getOrCreateEntry(user.id, day, ids);
    else {
      const { data, error } = await supabase
        .from('practice_sessions')
        .select('id,status,total,correct,accuracy,time_ms,completed_at')
        .eq('user_id', user.id)
        .eq('mode', 'daily')
        .eq('challenge_day', day)
        .maybeSingle();
      if (error) throw error;
      entry = data;
    }

    const { data: rawQuestions, error: questionError } = await supabase.from('questions').select('*').in('id', ids);
    if (questionError) throw questionError;
    const ordered = new Map((rawQuestions || []).map((question) => [question.id, question]));
    const questions = ids.map((id) => ordered.get(id)).filter(Boolean);
    if (questions.length !== 5) return bad(res, 'Today’s challenge questions are no longer available.', 503);

    const { data: board, error: boardError } = await supabase
      .from('practice_sessions')
      .select('user_id,correct,total,accuracy,time_ms,profiles(gamer_tag,avatar)')
      .eq('mode', 'daily')
      .eq('challenge_day', day)
      .eq('status', 'completed')
      .order('accuracy', { ascending: false })
      .order('correct', { ascending: false })
      .order('time_ms', { ascending: true })
      .limit(20);
    if (boardError) throw boardError;

    return res.status(200).json({
      day,
      entry,
      questions: req.method === 'POST' && entry?.status !== 'completed' ? questions.map(publicQuestion) : [],
      leaderboard: (board || []).map((row, index) => ({
        position: index + 1,
        gamerTag: row.profiles?.gamer_tag || 'Player',
        avatar: row.profiles?.avatar || '',
        correct: row.correct,
        total: row.total,
        accuracy: row.accuracy,
        timeMs: row.time_ms,
      })),
    });
  } catch (err) {
    return fail(res, err);
  }
}
