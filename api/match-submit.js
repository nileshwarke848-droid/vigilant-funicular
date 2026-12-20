import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';
import { gradeAnswer, awardXp, checkAchievements, DIFFICULTY_INDEX } from '../serverlib/game.js';

function eloDelta(myRating, oppRating, score, k = 32) {
  const expected = 1 / (1 + Math.pow(10, (oppRating - myRating) / 400));
  const raw = k * (score - expected);
  return Math.max(-40, Math.min(40, Math.round(raw)));
}

function difficultyNorm(rows) {
  if (!rows.length) return 0;
  const sum = rows.reduce((s, r) => s + (DIFFICULTY_INDEX[r.difficulty] ?? 0), 0);
  return sum / rows.length / 3;
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const { matchId, answers } = req.body || {};
    if (!matchId) return bad(res, 'matchId is required.');
    if (!Array.isArray(answers)) return bad(res, 'answers must be an array.');

    const { data: match, error } = await supabase
      .from('matches')
      .select('*')
      .eq('id', matchId)
      .maybeSingle();
    if (error) throw error;
    if (!match) return bad(res, 'Match not found.', 404);

    const { data: meRow } = await supabase
      .from('match_participants')
      .select('*')
      .eq('match_id', matchId)
      .eq('user_id', user.id)
      .maybeSingle();
    if (!meRow) return bad(res, 'You are not in this match.', 403);
    if (meRow.submitted_at) return res.status(409).json({ error: 'Already submitted for this match.' });
    if (match.status !== 'active') return bad(res, 'This match is not active.');

    const ids = Array.isArray(match.question_ids) ? match.question_ids : [];
    const { data: questions, error: eq } = await supabase
      .from('questions')
      .select('*')
      .in('id', ids);
    if (eq) throw eq;
    const qmap = new Map((questions || []).map((q) => [q.id, q]));

    const seen = new Set();
    const results = [];
    let correct = 0;
    let total = 0;
    let timeMs = 0;

    for (const a of answers) {
      const qid = Number(a?.questionId);
      const q = qmap.get(qid);
      if (!q || seen.has(qid)) continue;
      seen.add(qid);
      const ok = gradeAnswer(q, a.answer);
      total += 1;
      if (ok) correct += 1;
      timeMs += Math.max(0, Math.min(600000, Number(a.timeMs) || 0));
      results.push({
        questionId: qid,
        correct: ok,
        selected: String(a.answer ?? ''),
        answer: q.answer,
        prompt: q.prompt,
        notation: q.notation,
        options: q.options,
        qtype: q.qtype,
        explanation: q.explanation,
        steps: q.steps,
        mistakeTag: q.mistake_tag,
        difficulty: q.difficulty,
        topicId: q.topic_id,
        chapterId: q.chapter_id,
      });
    }

    const accuracy = total ? Math.round((correct / total) * 1000) / 10 : 0;
    const score = Math.round(accuracy * 10 + difficultyNorm(results) * 100);

    await supabase
      .from('match_participants')
      .update({
        correct,
        total,
        score,
        answers: results.map((r) => ({ questionId: r.questionId, selected: r.selected, correct: r.correct })),
        submitted_at: new Date().toISOString(),
      })
      .eq('id', meRow.id);

    // Attempts feed mastery / history for every competitive mode.
    if (results.length) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('attempts, correct_answers')
        .eq('id', user.id)
        .maybeSingle();
      if (prof) {
        await supabase
          .from('profiles')
          .update({
            attempts: (prof.attempts || 0) + results.length,
            correct_answers: (prof.correct_answers || 0) + correct,
          })
          .eq('id', user.id);
      }
    }

    const xp = correct * 6 + (total >= 3 ? 15 : 0);
    if (xp) await awardXp(user.id, xp, 'match', matchId);

    // Is everyone done?
    const { data: parts } = await supabase
      .from('match_participants')
      .select('*')
      .eq('match_id', matchId);
    const everyoneIn = (parts || []).every((p) => p.submitted_at);

    let ratingDelta = 0;
    let myNewRating = meRow.rating_before || 800;
    let outcome = null;

    if (everyoneIn) {
      const { data: fresh } = await supabase
        .from('match_participants')
        .select('*')
        .eq('match_id', matchId);
      const mine = (fresh || []).find((p) => p.user_id === user.id);

      if (match.mode === 'tournament') {
        const others = (fresh || []).filter((participant) => participant.user_id !== user.id);
        const rival = others[0];
        const won = Boolean(rival) && mine.score > rival.score;
        const draw = Boolean(rival) && mine.score === rival.score;
        await supabase.from('match_participants').update({ rating_after: mine.rating_before || 800, is_winner: won }).eq('id', mine.id);
        if (rival) await supabase.from('match_participants').update({ rating_after: rival.rating_before || 800, is_winner: !won && !draw }).eq('id', rival.id);
        outcome = { type: 'tournament', delta: 0, rating: mine.rating_before || 800, won, draw };
      } else if (match.mode === 'ranked') {
        const oppRating = 1000 + difficultyNorm(results) * 450;
        const s = accuracy / 100 * 0.75 + difficultyNorm(results) * 0.25;
        ratingDelta = eloDelta(mine.rating_before || 800, oppRating, s, 32);
        myNewRating = Math.max(0, (mine.rating_before || 800) + ratingDelta);
        await supabase
          .from('match_participants')
          .update({ rating_after: myNewRating, is_winner: accuracy >= 60 })
          .eq('id', mine.id);
        await supabase.from('profiles').update({ rating: myNewRating }).eq('id', user.id);
        outcome = { type: 'ranked', delta: ratingDelta, rating: myNewRating };
      } else {
        const others = (fresh || []).filter((p) => p.user_id !== user.id);
        for (const other of others) {
          const myScore = mine.score || 0;
          const theirScore = other.score || 0;
          const iWon = myScore > theirScore;
          const draw = myScore === theirScore;
          const s = draw ? 0.5 : iWon ? 1 : 0;
          const d = eloDelta(mine.rating_before || 800, other.rating_before || 800, s, 24);
          const theirD = -d;
          const myNew = Math.max(0, (mine.rating_before || 800) + d);
          const theirNew = Math.max(0, (other.rating_before || 800) + theirD);
          await supabase
            .from('match_participants')
            .update({ rating_after: myNew, is_winner: iWon })
            .eq('id', mine.id);
          await supabase
            .from('match_participants')
            .update({ rating_after: theirNew, is_winner: !iWon && !draw })
            .eq('id', other.id);
          await supabase.from('profiles').update({ rating: myNew }).eq('id', user.id);
          await supabase.from('profiles').update({ rating: theirNew }).eq('id', other.user_id);
          if (other.user_id === user.id) continue;
          ratingDelta = d;
          myNewRating = myNew;
          outcome = { type: 'duel', delta: d, rating: myNew, won: iWon, draw };
        }
        if (!others.length) {
          outcome = { type: 'solo', delta: 0, rating: mine.rating_before || 800 };
        }
      }

      await supabase
        .from('matches')
        .update({ status: 'completed', completed_at: new Date().toISOString() })
        .eq('id', matchId);
    }

    const achievements = everyoneIn ? await checkAchievements(user.id) : [];

    return res.status(200).json({
      results,
      correct,
      total,
      accuracy,
      score,
      xp,
      ratingDelta,
      rating: myNewRating,
      waiting: !everyoneIn,
      outcome,
      achievements,
    });
  } catch (err) {
    return fail(res, err);
  }
}
