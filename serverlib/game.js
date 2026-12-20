import supabase from '../api/db-client.js';

/* ------------------------------------------------------------------ *
 * Progression math — kept in one place so client and server agree.
 * ------------------------------------------------------------------ */

export const DIFFICULTY_XP = { Easy: 8, Medium: 15, Hard: 25, Expert: 40 };
export const DIFFICULTY_INDEX = { Easy: 0, Medium: 1, Hard: 2, Expert: 3 };
export const DIFFICULTIES = ['Easy', 'Medium', 'Hard', 'Expert'];

export const XP_PER_LEVEL_UNIT = 120;

export function levelFor(xp) {
  return Math.floor(Math.sqrt(Math.max(0, xp) / XP_PER_LEVEL_UNIT)) + 1;
}

export function xpFloorForLevel(level) {
  return XP_PER_LEVEL_UNIT * (level - 1) * (level - 1);
}

export function levelProgress(xp) {
  const total = Math.max(0, Number(xp) || 0);
  const level = levelFor(total);
  const floor = xpFloorForLevel(level);
  const next = xpFloorForLevel(level + 1);
  return {
    level,
    xp: total,
    floor,
    next,
    into: total - floor,
    span: next - floor,
    pct: next === floor ? 1 : Math.max(0, Math.min(1, (total - floor) / (next - floor))),
  };
}

/* Rating tiers. Every tier spans 400 points (Bronze is 3x400 so new
 * players have room to fall). Divisions run III -> I inside each tier. */
export const TIERS = [
  { name: 'Bronze', min: 0, max: 1200, color: '#d98b4a', glow: 'rgba(217,139,74,0.45)' },
  { name: 'Silver', min: 1200, max: 1600, color: '#c9d6e8', glow: 'rgba(201,214,232,0.4)' },
  { name: 'Gold', min: 1600, max: 2000, color: '#f5c451', glow: 'rgba(245,196,81,0.45)' },
  { name: 'Platinum', min: 2000, max: 2400, color: '#7fe3d4', glow: 'rgba(127,227,212,0.4)' },
  { name: 'Diamond', min: 2400, max: 2800, color: '#7cc4ff', glow: 'rgba(124,196,255,0.45)' },
  { name: 'Master', min: 2800, max: 3200, color: '#c084fc', glow: 'rgba(192,132,252,0.45)' },
  { name: 'Grandmaster', min: 3200, max: 3600, color: '#ff8a8a', glow: 'rgba(255,138,138,0.45)' },
  { name: 'Math Legend', min: 3600, max: 99999, color: '#ffd166', glow: 'rgba(255,209,102,0.5)' },
];

export const START_RATING = 800;

export function tierFor(rating) {
  const r = Number(rating) || 0;
  const tier = TIERS.find((t) => r >= t.min && r < t.max) || TIERS[0];
  const span = tier.max - tier.min;
  const divSize = span / 3;
  const idx = Math.max(0, Math.min(2, Math.floor((r - tier.min) / divSize)));
  const roman = ['III', 'II', 'I'][idx];
  const isApex = tier.name === 'Math Legend' || tier.name === 'Grandmaster';
  return {
    ...tier,
    division: isApex ? '' : roman,
    label: isApex ? tier.name : `${tier.name} ${roman}`,
    short: isApex ? tier.name : `${tier.name} ${roman}`,
    index: TIERS.indexOf(tier),
  };
}

/* ------------------------------------------------------------------ *
 * XP ledger + profile sync
 * ------------------------------------------------------------------ */

export async function awardXp(userId, amount, reason, refId = null) {
  const amt = Math.round(Number(amount) || 0);
  if (!amt || !userId) return 0;
  const { error: e1 } = await supabase
    .from('xp_transactions')
    .insert({ user_id: userId, amount: amt, reason, ref_id: refId ? String(refId) : null });
  if (e1) throw e1;

  const { data: p } = await supabase.from('profiles').select('xp').eq('id', userId).maybeSingle();
  if (!p) return 0;
  const nextXp = Math.max(0, (p.xp || 0) + amt);
  const { error: e2 } = await supabase
    .from('profiles')
    .update({ xp: nextXp, level: levelFor(nextXp) })
    .eq('id', userId);
  if (e2) throw e2;

  await bumpWeekly(userId, amt, 0, 0);
  return amt;
}

export function istDate(date = new Date()) {
  // Returns a Date whose UTC fields describe Indian Standard Time.
  return new Date(date.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
}

export function istDayKey(date = new Date()) {
  return istDate(date).toISOString().slice(0, 10);
}

export function istWeekKey(date = new Date()) {
  const d = istDate(date);
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  const monday = new Date(d.getTime());
  monday.setUTCDate(monday.getUTCDate() - day);
  return monday.toISOString().slice(0, 10);
}

export async function bumpWeekly(userId, xp, questions, correct) {
  const weekKey = istWeekKey();
  const { data: existing } = await supabase
    .from('weekly_stats')
    .select('*')
    .eq('user_id', userId)
    .eq('week_key', weekKey)
    .maybeSingle();
  if (existing) {
    await supabase
      .from('weekly_stats')
      .update({
        xp: (existing.xp || 0) + xp,
        questions: (existing.questions || 0) + questions,
        correct: (existing.correct || 0) + correct,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id);
  } else {
    await supabase.from('weekly_stats').insert({
      user_id: userId,
      week_key: weekKey,
      xp,
      questions,
      correct,
    });
  }
}

export async function bumpChapter(userId, chapterId, attempts, correct, xp) {
  if (!chapterId) return;
  const { data: existing } = await supabase
    .from('chapter_stats')
    .select('*')
    .eq('user_id', userId)
    .eq('chapter_id', chapterId)
    .maybeSingle();
  if (existing) {
    await supabase
      .from('chapter_stats')
      .update({
        attempts: (existing.attempts || 0) + attempts,
        correct: (existing.correct || 0) + correct,
        xp: (existing.xp || 0) + xp,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id);
  } else {
    await supabase.from('chapter_stats').insert({
      user_id: userId,
      chapter_id: chapterId,
      attempts,
      correct,
      xp,
    });
  }
}

/* ------------------------------------------------------------------ *
 * Topic mastery — mastery eases towards 100% as evidence accumulates.
 * ------------------------------------------------------------------ */

export function masteryScore(correct, attempts) {
  if (!attempts) return 0;
  const acc = correct / attempts;
  const confidence = attempts / (attempts + 2);
  return Math.round(100 * acc * confidence * 100) / 100;
}

export async function recordMastery(userId, rows) {
  const byTopic = new Map();
  for (const r of rows) {
    if (!r.topicId) continue;
    const cur = byTopic.get(r.topicId) || { topicId: r.topicId, chapterId: r.chapterId, correct: 0, attempts: 0 };
    cur.attempts += 1;
    if (r.correct) cur.correct += 1;
    byTopic.set(r.topicId, cur);
  }
  for (const t of byTopic.values()) {
    const { data: existing } = await supabase
      .from('topic_mastery')
      .select('*')
      .eq('user_id', userId)
      .eq('topic_id', t.topicId)
      .maybeSingle();
    const attempts = (existing?.attempts || 0) + t.attempts;
    const correct = (existing?.correct || 0) + t.correct;
    const payload = {
      user_id: userId,
      topic_id: t.topicId,
      chapter_id: t.chapterId,
      attempts,
      correct,
      mastery: masteryScore(correct, attempts),
      updated_at: new Date().toISOString(),
    };
    if (existing) await supabase.from('topic_mastery').update(payload).eq('id', existing.id);
    else await supabase.from('topic_mastery').insert(payload);
  }
}

/* ------------------------------------------------------------------ *
 * Answer grading — the browser never decides correctness.
 * ------------------------------------------------------------------ */

function normMulti(v) {
  return String(v ?? '')
    .split(',')
    .map((x) => x.trim().toUpperCase())
    .filter(Boolean)
    .sort()
    .join(',');
}

export function gradeAnswer(question, selected) {
  const ans = String(question.answer ?? '').trim();
  const sel = String(selected ?? '').trim();
  if (!sel) return false;
  if (question.qtype === 'numerical') {
    const a = Number.parseFloat(ans);
    const b = Number.parseFloat(sel);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
    const tol = Math.max(Number(question.tolerance) || 0.001, Math.abs(a) * 1e-6);
    return Math.abs(a - b) <= tol;
  }
  if (question.qtype === 'multi') return normMulti(ans) === normMulti(sel) && normMulti(sel).length > 0;
  return ans.toUpperCase() === sel.toUpperCase();
}

export function publicQuestion(q) {
  return {
    id: q.id,
    qtype: q.qtype,
    difficulty: q.difficulty,
    marks: q.marks,
    prompt: q.prompt,
    notation: q.notation,
    options: q.options,
    topicId: q.topic_id,
    chapterId: q.chapter_id,
  };
}

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ------------------------------------------------------------------ *
 * Achievements — evaluated server-side after every progression event.
 * ------------------------------------------------------------------ */

export async function checkAchievements(userId) {
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (!profile) return [];

  const [{ data: sessions }, { data: mastery }, { data: survival }, { data: attemptDates }] =
    await Promise.all([
      supabase
        .from('practice_sessions')
        .select('total, correct, accuracy, mode')
        .eq('user_id', userId)
        .eq('status', 'completed'),
      supabase.from('topic_mastery').select('chapter_id, mastery').eq('user_id', userId),
      supabase.from('survival_runs').select('stage').eq('user_id', userId).order('stage', { ascending: false }).limit(1),
      supabase
        .from('attempts')
        .select('created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(500),
    ]);

  const totalAttempts = profile.attempts || 0;
  const bestSession = (sessions || []).reduce(
    (best, s) => (s.total >= 10 && Number(s.accuracy) > best ? Number(s.accuracy) : best),
    0
  );
  const hasVictory = (sessions || []).some((s) => s.total >= 5 && Number(s.accuracy) >= 60);
  const hasRanked = (sessions || []).some((s) => s.mode === 'ranked' && s.total > 0);

  const byChapter = new Map();
  for (const m of mastery || []) {
    const cur = byChapter.get(m.chapter_id) || [];
    cur.push(Number(m.mastery) || 0);
    byChapter.set(m.chapter_id, cur);
  }
  const chapterConqueror = [...byChapter.values()].some(
    (list) => list.length >= 2 && list.every((v) => v >= 75)
  );

  const days = new Set(
    (attemptDates || []).map((a) => new Date(a.created_at).toISOString().slice(0, 10))
  );
  let streak = 0;
  const cursor = new Date();
  if (!days.has(cursor.toISOString().slice(0, 10))) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  const bestStage = survival && survival[0] ? survival[0].stage : 0;

  const rules = {
    first_victory: hasVictory,
    hundred_questions: totalAttempts >= 100,
    perfect_accuracy: bestSession >= 100,
    chapter_conqueror: chapterConqueror,
    streak_7: streak >= 7,
    ranked_challenger: hasRanked,
    mathematical_master: (profile.level || 1) >= 10,
    survival_ten: bestStage >= 10,
  };

  const { data: defs } = await supabase.from('achievements').select('*');
  const newlyEarned = [];
  for (const def of defs || []) {
    if (!rules[def.code]) continue;
    const { data: existing } = await supabase
      .from('user_achievements')
      .select('id')
      .eq('user_id', userId)
      .eq('achievement_id', def.id)
      .maybeSingle();
    if (existing) continue;
    await supabase.from('user_achievements').insert({
      user_id: userId,
      achievement_id: def.id,
      earned_at: new Date().toISOString(),
    });
    newlyEarned.push(def);
  }

  if (newlyEarned.length) {
    await awardXp(userId, 50 * newlyEarned.length, 'achievement', newlyEarned.map((a) => a.code).join(','));
  }
  return newlyEarned;
}
