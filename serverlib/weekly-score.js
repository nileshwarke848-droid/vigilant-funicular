import supabase from '../api/db-client.js';
import { DIFFICULTY_INDEX } from './game.js';

export async function weeklySkillBoard(weekKey) {
  const start = new Date(`${weekKey}T00:00:00.000+05:30`);
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  const attempts = [];
  for (let page = 0; page < 100; page += 1) {
    const { data, error } = await supabase
      .from('attempts')
      .select('user_id,question_id,is_correct,created_at,questions(difficulty)')
      .gte('created_at', start.toISOString())
      .lt('created_at', end.toISOString())
      .order('created_at', { ascending: true })
      .range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    attempts.push(...(data || []));
    if (!data || data.length < 1000) break;
  }

  const byStudent = new Map();
  for (const attempt of attempts) {
    const student = byStudent.get(attempt.user_id) || { seen: new Set(), attempts: [] };
    if (student.seen.has(attempt.question_id) || student.attempts.length >= 50) continue;
    student.seen.add(attempt.question_id);
    student.attempts.push(attempt);
    byStudent.set(attempt.user_id, student);
  }
  const qualified = [...byStudent.entries()].filter(([, student]) => student.attempts.length >= 5);
  const ids = qualified.map(([id]) => id);
  const [{ data: profiles, error: profileError }, { data: xpRows, error: xpError }] = await Promise.all([
    ids.length ? supabase.from('profiles').select('id,gamer_tag,avatar,rating,xp,level').in('id', ids) : Promise.resolve({ data: [], error: null }),
    ids.length ? supabase.from('weekly_stats').select('user_id,xp').eq('week_key', weekKey).in('user_id', ids) : Promise.resolve({ data: [], error: null }),
  ]);
  if (profileError) throw profileError;
  if (xpError) throw xpError;
  const profilesById = new Map((profiles || []).map((profile) => [profile.id, profile]));
  const xpById = new Map((xpRows || []).map((row) => [row.user_id, row.xp]));

  return qualified.flatMap(([id, student]) => {
    const profile = profilesById.get(id);
    if (!profile) return [];
    const correctRows = student.attempts.filter((attempt) => attempt.is_correct);
    const correct = correctRows.length;
    const accuracy = correct / student.attempts.length;
    const difficulty = correct
      ? correctRows.reduce((sum, attempt) => sum + (DIFFICULTY_INDEX[attempt.questions?.difficulty] || 0), 0) / correct / 3
      : 0;
    const skillScore = Math.round((accuracy * 85 + difficulty * 15) * 10) / 10;
    return [{
      ...profile,
      keyStat: skillScore,
      skillScore,
      weekly: {
        xp: xpById.get(id) || 0,
        questions: student.attempts.length,
        correct,
        accuracy: Math.round(accuracy * 1000) / 10,
        skillScore,
      },
    }];
  }).sort((a, b) => b.skillScore - a.skillScore || b.weekly.accuracy - a.weekly.accuracy || b.rating - a.rating || a.id.localeCompare(b.id));
}
