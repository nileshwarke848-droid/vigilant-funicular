import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';
import { awardXp, istDayKey, istDate } from '../serverlib/game.js';

function dayStartIso() {
  const d = istDate();
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method === 'GET') {
      const dayKey = istDayKey();
      const since = dayStartIso();

      const { data: defs, error: ed } = await supabase
        .from('missions')
        .select('*')
        .eq('active', true)
        .order('sort_order', { ascending: true });
      if (ed) throw ed;
      if (!defs?.length) return res.status(200).json({ dayKey, missions: [] });

      const { data: existing } = await supabase
        .from('user_missions')
        .select('*')
        .eq('user_id', user.id)
        .eq('date_key', dayKey);
      const have = new Map((existing || []).map((r) => [r.mission_id, r]));

      const missing = defs.filter((d) => !have.has(d.id));
      if (missing.length) {
        await supabase.from('user_missions').insert(
          missing.map((d) => ({
            user_id: user.id,
            mission_id: d.id,
            date_key: dayKey,
            progress: 0,
            completed: false,
            claimed: false,
          }))
        );
      }

      const [{ data: attempts }, { data: sessions }, { data: chapters }, { data: runs }, { data: xpRows }] =
        await Promise.all([
          supabase
            .from('attempts')
            .select('is_correct')
            .eq('user_id', user.id)
            .gte('created_at', since),
          supabase
            .from('practice_sessions')
            .select('accuracy, total')
            .eq('user_id', user.id)
            .eq('status', 'completed')
            .gte('started_at', since),
          supabase
            .from('chapter_stats')
            .select('chapter_id')
            .eq('user_id', user.id)
            .gte('updated_at', since),
          supabase
            .from('survival_runs')
            .select('stage')
            .eq('user_id', user.id)
            .gte('created_at', since),
          supabase
            .from('xp_transactions')
            .select('amount')
            .eq('user_id', user.id)
            .gte('created_at', since),
        ]);

      const answered = (attempts || []).length;
      const correct = (attempts || []).filter((a) => a.is_correct).length;
      const distinctChapters = new Set((chapters || []).map((c) => c.chapter_id)).size;
      const bestStage = (runs || []).reduce((m, r) => Math.max(m, r.stage || 0), 0);
      const perfect = (sessions || []).filter((s) => Number(s.accuracy) === 100 && s.total >= 5).length;
      const xpToday = (xpRows || []).reduce((s, r) => s + (r.amount || 0), 0);

      const metrics = {
        questions: answered,
        correct,
        chapters: distinctChapters,
        survival: bestStage,
        perfect,
        xp: xpToday,
      };

      const { data: rows } = await supabase
        .from('user_missions')
        .select('*')
        .eq('user_id', user.id)
        .eq('date_key', dayKey);
      const byMission = new Map((rows || []).map((r) => [r.mission_id, r]));

      const missions = defs.map((d) => {
        const row = byMission.get(d.id) || {};
        const raw = metrics[d.metric] ?? 0;
        const progress = Math.min(Number(d.target), raw);
        const completed = progress >= Number(d.target);
        return {
          id: d.id,
          code: d.code,
          title: d.title,
          description: d.description,
          icon: d.icon,
          metric: d.metric,
          target: d.target,
          xpReward: d.xp_reward,
          progress,
          completed,
          claimed: Boolean(row.claimed),
        };
      });

      return res.status(200).json({ dayKey, missions });
    }

    if (req.method === 'POST') {
      const { missionId } = req.body || {};
      const id = Number(missionId);
      if (!id) return bad(res, 'missionId is required.');
      const dayKey = istDayKey();
      const { data: def } = await supabase
        .from('missions')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (!def) return bad(res, 'Mission not found.', 404);

      const { data: row } = await supabase
        .from('user_missions')
        .select('*')
        .eq('user_id', user.id)
        .eq('mission_id', id)
        .eq('date_key', dayKey)
        .maybeSingle();
      if (!row) return bad(res, 'Mission not started for today.');
      if (row.claimed) return res.status(409).json({ error: 'Reward already claimed.' });

      // Re-verify progress server-side; never trust a client-sent completion flag.
      const { data: attempts } = await supabase
        .from('attempts')
        .select('is_correct')
        .eq('user_id', user.id)
        .gte('created_at', dayStartIso());
      const answered = (attempts || []).length;
      const correct = (attempts || []).filter((a) => a.is_correct).length;
      let value = 0;
      if (def.metric === 'questions') value = answered;
      else if (def.metric === 'correct') value = correct;
      else {
        const { data: extra } = await supabase
          .from('chapter_stats')
          .select('chapter_id')
          .eq('user_id', user.id)
          .gte('updated_at', dayStartIso());
        value = new Set((extra || []).map((c) => c.chapter_id)).size;
      }
      if (value < Number(def.target)) {
        return bad(res, `Mission incomplete (${value}/${def.target}).`);
      }

      await supabase
        .from('user_missions')
        .update({ completed: true, claimed: true, progress: value })
        .eq('id', row.id);
      const xp = await awardXp(user.id, def.xp_reward, 'mission', def.id);
      return res.status(200).json({ xp, claimed: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return fail(res, err);
  }
}
