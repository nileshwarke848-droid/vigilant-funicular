import { randomUUID } from 'node:crypto';
import supabase from '../api/db-client.js';
import { buildAdaptiveSet } from './adaptive-selection.js';
export { buildAdaptiveSet } from './adaptive-selection.js';
import {
  DIFFICULTY_XP,
  DIFFICULTY_INDEX,
  DIFFICULTIES,
  gradeAnswer,
  awardXp,
  bumpChapter,
  bumpWeekly,
  recordMastery,
  checkAchievements,
  istDate,
  shuffle,
} from './game.js';

const DAILY_PRACTICE_XP_CAP = 800;
const REPEAT_MASTERED_AT = 3;

function dayStartIso() {
  const d = istDate();
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

/* ------------------------------------------------------------------ *
 * Question selection
 * ------------------------------------------------------------------ */

export async function loadPool({ chapterId, topicId, difficulty }) {
  let q = supabase.from('questions').select('*').eq('status', 'published');
  if (topicId) q = q.eq('topic_id', topicId);
  else if (chapterId) q = q.eq('chapter_id', chapterId);
  if (difficulty && difficulty !== 'mixed') q = q.eq('difficulty', difficulty);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

export async function recentQuestionIds(userId, limit = 80) {
  const { data } = await supabase
    .from('attempts')
    .select('question_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  return new Set((data || []).map((a) => a.question_id));
}

export function buildSet(pool, count, difficulty, recent = new Set()) {
  const fresh = pool.filter((q) => !recent.has(q.id));
  const stale = pool.filter((q) => recent.has(q.id));
  const ordered = fresh.concat(stale);

  if (difficulty && difficulty !== 'mixed') return shuffle(ordered).slice(0, count);

  const buckets = {};
  for (const d of DIFFICULTIES) buckets[d] = [];
  for (const q of ordered) (buckets[q.difficulty] || buckets.Easy).push(q);
  for (const d of DIFFICULTIES) buckets[d] = shuffle(buckets[d]);

  const out = [];
  const rotation = ['Easy', 'Easy', 'Medium', 'Medium', 'Medium', 'Hard', 'Hard', 'Hard', 'Expert', 'Expert'];
  let guard = 0;
  while (out.length < count && guard < 500) {
    const want = rotation[out.length % rotation.length];
    const bucket = buckets[want].length
      ? buckets[want]
      : DIFFICULTIES.map((d) => buckets[d]).find((b) => b.length);
    if (!bucket || !bucket.length) break;
    out.push(bucket.shift());
    guard += 1;
  }
  return shuffle(out);
}


export function buildSurvivalSet(pool, count = 20) {
  const buckets = {};
  for (const d of DIFFICULTIES) buckets[d] = shuffle(pool.filter((q) => q.difficulty === d));
  const out = [];
  const pattern = [
    'Easy', 'Easy', 'Easy', 'Easy',
    'Medium', 'Medium', 'Medium',
    'Hard', 'Hard', 'Hard',
    'Expert', 'Expert', 'Expert', 'Expert',
    'Hard', 'Hard', 'Expert', 'Expert', 'Expert', 'Expert',
  ];
  for (const want of pattern) {
    if (out.length >= count) break;
    const b = buckets[want];
    if (b && b.length) out.push(b.shift());
    else {
      const alt = DIFFICULTIES.map((d) => buckets[d]).find((x) => x.length);
      if (alt) out.push(alt.shift());
    }
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * Grading — the only place correctness and XP are decided.
 * ------------------------------------------------------------------ */

export async function applyAnswers({ userId, session, answers, mode }) {
  const ids = Array.isArray(session.question_ids) ? session.question_ids : [];
  if (!ids.length) return { results: [], correct: 0, total: 0, xp: 0, session };

  const { data: questions, error: eq } = await supabase
    .from('questions')
    .select('*')
    .in('id', ids);
  if (eq) throw eq;
  const qmap = new Map((questions || []).map((q) => [q.id, q]));

  const { data: already } = await supabase
    .from('attempts')
    .select('question_id')
    .eq('session_id', session.id);
  const answeredInSession = new Set((already || []).map((a) => a.question_id));

  const { data: prior } = await supabase
    .from('attempts')
    .select('question_id, is_correct')
    .eq('user_id', userId)
    .in('question_id', ids);
  const priorCorrect = {};
  for (const a of prior || []) {
    if (a.is_correct) priorCorrect[a.question_id] = (priorCorrect[a.question_id] || 0) + 1;
  }

  const { data: todayXpRows } = await supabase
    .from('xp_transactions')
    .select('amount')
    .eq('user_id', userId)
    .eq('reason', 'practice')
    .gte('created_at', dayStartIso());
  let practiceXpToday = (todayXpRows || []).reduce((s, r) => s + (r.amount || 0), 0);

  const results = [];
  const rows = [];
  let gainedXp = 0;
  let batchCorrect = 0;

  for (const a of Array.isArray(answers) ? answers : []) {
    const qid = Number(a?.questionId);
    const q = qmap.get(qid);
    if (!q) continue;
    if (answeredInSession.has(qid)) continue;
    if (rows.some((r) => r.question_id === qid)) continue;

    const correct = gradeAnswer(q, a.answer);
    const timeMs = Math.max(0, Math.min(600000, Number(a.timeMs) || 0));
    rows.push({
      id: randomUUID(),
      session_id: session.id,
      user_id: userId,
      question_id: qid,
      selected: String(a.answer ?? '').slice(0, 400),
      is_correct: correct,
      time_ms: timeMs,
    });

    let xp = 0;
    if (correct) {
      const mastered = (priorCorrect[qid] || 0) >= REPEAT_MASTERED_AT;
      if (!mastered && practiceXpToday < DAILY_PRACTICE_XP_CAP) {
        xp = DIFFICULTY_XP[q.difficulty] || 10;
        practiceXpToday += xp;
        gainedXp += xp;
      }
      batchCorrect += 1;
    }

    results.push({
      questionId: qid,
      correct,
      xp,
      selected: String(a.answer ?? ''),
      answer: q.answer,
      qtype: q.qtype,
      prompt: q.prompt,
      notation: q.notation,
      options: q.options,
      explanation: q.explanation,
      steps: q.steps,
      mistakeTag: q.mistake_tag,
      difficulty: q.difficulty,
      topicId: q.topic_id,
      chapterId: q.chapter_id,
    });
  }

  if (rows.length) {
    const { error: ei } = await supabase.from('attempts').insert(rows);
    if (ei) throw ei;
    await bumpWeekly(userId, 0, rows.length, batchCorrect);
  }

  // Recompute session totals from persisted attempts (idempotent).
  const { data: allAttempts } = await supabase
    .from('attempts')
    .select('is_correct, time_ms, question_id')
    .eq('session_id', session.id);
  const total = (allAttempts || []).length;
  const correctTotal = (allAttempts || []).filter((a) => a.is_correct).length;
  const submittedAnswerTime = (allAttempts || []).reduce((s, a) => s + (a.time_ms || 0), 0);
  // Daily score tie-breaks use server elapsed time, never a browser-supplied timer value.
  const timeMs = mode === 'daily'
    ? Math.max(0, Date.now() - new Date(session.started_at).getTime())
    : submittedAnswerTime;
  const accuracy = total ? Math.round((correctTotal / total) * 1000) / 10 : 0;

  if (gainedXp > 0) await awardXp(userId, gainedXp, 'practice', session.id);

  // Profile counters (read-modify-write; single writer per user request).
  const { data: prof } = await supabase.from('profiles').select('attempts, correct_answers').eq('id', userId).maybeSingle();
  if (prof) {
    await supabase
      .from('profiles')
      .update({
        attempts: (prof.attempts || 0) + rows.length,
        correct_answers: (prof.correct_answers || 0) + batchCorrect,
      })
      .eq('id', userId);
  }

  if (rows.length) {
    await recordMastery(
      userId,
      rows.map((r) => ({
        topicId: qmap.get(r.question_id)?.topic_id,
        chapterId: qmap.get(r.question_id)?.chapter_id,
        correct: r.is_correct,
      }))
    );
    const byChapter = new Map();
    for (const r of rows) {
      const ch = qmap.get(r.question_id)?.chapter_id;
      if (!ch) continue;
      const cur = byChapter.get(ch) || { attempts: 0, correct: 0, xp: 0 };
      cur.attempts += 1;
      if (r.is_correct) cur.correct += 1;
      cur.xp += results.find((x) => x.questionId === r.question_id)?.xp || 0;
      byChapter.set(ch, cur);
    }
    for (const [ch, v] of byChapter) await bumpChapter(userId, ch, v.attempts, v.correct, v.xp);
  }

  const questionCount = ids.length;
  const wrongInBatch = results.some((r) => !r.correct);
  const finished = total >= questionCount || (mode === 'survival' && wrongInBatch);

  if (finished) {
    let bonus = 0;
    if (total >= 5) bonus += 10;
    if (total >= 5 && accuracy === 100) bonus += 30;
    if (bonus) {
      gainedXp += bonus;
      await awardXp(userId, bonus, 'session_bonus', session.id);
    }
  }

  const patch = {
    total,
    correct: correctTotal,
    accuracy,
    time_ms: timeMs,
    xp_earned: (session.xp_earned || 0) + gainedXp,
  };
  if (finished) {
    patch.status = 'completed';
    patch.completed_at = new Date().toISOString();
    if (mode === 'survival') {
      patch.survival_stage = correctTotal;
    }
  }
  const { data: updated, error: es } = await supabase
    .from('practice_sessions')
    .update(patch)
    .eq('id', session.id)
    .select('*')
    .single();
  if (es) throw es;

  if (finished && mode === 'survival') {
    const { data: best } = await supabase
      .from('survival_runs')
      .select('stage')
      .eq('user_id', userId)
      .order('stage', { ascending: false })
      .limit(1)
      .maybeSingle();
    await supabase.from('survival_runs').insert({
      user_id: userId,
      stage: correctTotal,
      correct: correctTotal,
      is_best: !best || correctTotal > best.stage,
    });
  }

  let achievements = [];
  if (finished) achievements = await checkAchievements(userId);

  return {
    results,
    correct: correctTotal,
    total,
    accuracy,
    timeMs,
    xp: gainedXp,
    finished,
    session: updated,
    achievements,
  };
}
