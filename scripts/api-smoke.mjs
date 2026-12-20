import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = Object.fromEntries(
  fs.readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, '')];
    })
);

process.env.NEXT_PUBLIC_SUPABASE_URL = env.VITE_SUPABASE_URL;
process.env.SUPABASE_SERVICE_ROLE_KEY = env.VITE_SUPABASE_ANON_KEY;

const auth = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    end() {
      return this;
    },
  };
}

async function call(handler, method, { query = {}, body, token } = {}) {
  const req = { method, query, body: body ?? {}, headers: token ? { authorization: `Bearer ${token}` } : {} };
  const res = mockRes();
  await handler(req, res);
  return { status: res.statusCode, body: res.body };
}

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? '  PASS' : '  FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

async function main() {
  const demo = await auth.auth.signInWithPassword({ email: 'demo@matharena.app', password: 'arena2026' });
  if (demo.error) throw demo.error;
  const token = demo.data.session.access_token;

  const me = await import('../api/me.js');
  const curriculum = await import('../api/curriculum.js');
  const sessions = await import('../api/sessions.js');
  const submit = await import('../api/session-submit.js');
  const answer = await import('../api/session-answer.js');
  const dashboard = await import('../api/dashboard.js');
  const matches = await import('../api/matches.js');
  const matchSubmit = await import('../api/match-submit.js');
  const leaderboard = await import('../api/leaderboard.js');
  const missions = await import('../api/missions.js');
  const achievements = await import('../api/achievements.js');
  const social = await import('../api/social.js');
  const questionsApi = await import('../api/questions.js');
  const admin = await import('../api/admin.js');
  const lessons = await import('../api/lessons.js');

  const meRes = await call(me.default, 'GET', { token });
  check('profile bootstrap', meRes.status === 200 && Boolean(meRes.body?.profile?.gamer_tag), meRes.body?.profile?.gamer_tag);
  check('derived tier', Boolean(meRes.body?.profile?.tier?.label), meRes.body?.profile?.tier?.label);
  const protectedWrite = await call(me.default, 'PATCH', { token, body: { xp: 99999, rating: 3000, is_admin: true } });
  check('protected fields refused', protectedWrite.status === 400, protectedWrite.body?.error);
  check('unauthenticated blocked', (await call(me.default, 'GET', {})).status === 401);

  const cur = await call(curriculum.default, 'GET', {});
  check('12 chapters', cur.body?.chapters?.length === 12);
  const topicId = cur.body.chapters[0].topics[0].id;
  const lessonRes = await call(lessons.default, 'GET', { query: { topicId } });
  check('lesson loads', lessonRes.body?.lessons?.length > 0);
  const read = await call(lessons.default, 'POST', { token, body: { lessonId: lessonRes.body.lessons[0].id } });
  check('lesson XP once', (await call(lessons.default, 'POST', { token, body: { lessonId: lessonRes.body.lessons[0].id } })).body?.xp === 0);

  const qs = await call(questionsApi.default, 'GET', { token });
  check('answers hidden from students', qs.body?.questions?.every((q) => !('answer' in q)), `${qs.body?.questions?.length} questions`);
  check('student cannot author questions', (await call(questionsApi.default, 'POST', { token, body: { prompt: 'x' } })).status === 403);

  const start = await call(sessions.default, 'POST', { token, body: { mode: 'practice', topicId, difficulty: 'mixed', count: 5 } });
  check('session starts', start.status === 201 && start.body?.questions?.length === 5);
  check('session hides answers', start.body?.questions?.every((q) => !('answer' in q)));
  const sid = start.body.session.id;
  check('malformed submit rejected', (await call(submit.default, 'POST', { token, body: { sessionId: sid, answers: 'x' } })).status === 400);
  const ans = start.body.questions.map((q) => ({
    questionId: q.id,
    answer: q.qtype === 'single' ? q.options[0].key : q.qtype === 'boolean' ? 'A' : '1',
    timeMs: 4000,
  }));
  const sub = await call(submit.default, 'POST', { token, body: { sessionId: sid, answers: ans } });
  check('server-side grading', sub.status === 200 && sub.body?.total === 5, `${sub.body?.correct}/5`);
  check('explanations returned', sub.body?.results?.every((r) => 'explanation' in r));
  check('XP awarded', sub.body?.xp > 0, `+${sub.body?.xp}`);
  check('session completed', sub.body?.session?.status === 'completed');
  check('duplicate submit blocked', (await call(submit.default, 'POST', { token, body: { sessionId: sid, answers: ans } })).status === 409);
  check('forged session blocked', (await call(submit.default, 'POST', { token, body: { sessionId: '00000000-0000-0000-0000-000000000000', answers: [] } })).status === 404);

  const surv = await call(sessions.default, 'POST', { token, body: { mode: 'survival', count: 20 } });
  const s1 = await call(answer.default, 'POST', { token, body: { sessionId: surv.body.session.id, questionId: surv.body.questions[0].id, answer: 'ZZZ', timeMs: 900 } });
  check('survival strike ends run', s1.body?.correct === false && s1.body?.finished === true);

  const ranked = await call(matches.default, 'POST', { token, body: { mode: 'ranked', config: { count: 10 } } });
  check('ranked match starts', ranked.status === 201 && ranked.body?.questions?.length === 10);
  const rankSubmit = await call(matchSubmit.default, 'POST', {
    token,
    body: {
      matchId: ranked.body.match.id,
      answers: ranked.body.questions.map((q) => ({
        questionId: q.id,
        answer: q.qtype === 'single' ? q.options[0].key : q.qtype === 'boolean' ? 'A' : '1',
        timeMs: 2500,
      })),
    },
  });
  check('ranked rating computed', typeof rankSubmit.body?.ratingDelta === 'number', `delta ${rankSubmit.body?.ratingDelta} → ${rankSubmit.body?.rating}`);
  check('duplicate match submit blocked', (await call(matchSubmit.default, 'POST', { token, body: { matchId: ranked.body.match.id, answers: [] } })).status === 409);

  const missionList = await call(missions.default, 'GET', { token });
  check('4 daily missions', missionList.body?.missions?.length === 4);
  check('mission progress real', missionList.body?.missions?.some((m) => m.progress > 0));
  const claimable = missionList.body.missions.find((m) => m.completed && !m.claimed);
  if (claimable) {
    check('mission claim', (await call(missions.default, 'POST', { token, body: { missionId: claimable.id } })).status === 200);
    check('double claim blocked', (await call(missions.default, 'POST', { token, body: { missionId: claimable.id } })).status === 409);
  }
  check('8 achievements', (await call(achievements.default, 'GET', { token })).body?.achievements?.length === 8);

  const dash = await call(dashboard.default, 'GET', { token });
  check('dashboard aggregates', dash.status === 200 && dash.body?.onboarded === true);
  check('dashboard sessions', (dash.body?.sessions?.length ?? 0) > 0);
  const gb = await call(leaderboard.default, 'GET', { query: { type: 'global', page: 1 } });
  check('global board', gb.status === 200 && gb.body?.entries?.length > 0, `${gb.body?.total} players`);
  check('weekly board', (await call(leaderboard.default, 'GET', { query: { type: 'weekly', page: 1 } })).status === 200);
  check('chapter board', (await call(leaderboard.default, 'GET', { query: { type: 'chapter', page: 1, chapterId: cur.body.chapters[0].id } })).status === 200);
  check('friends board', (await call(leaderboard.default, 'GET', { token, query: { type: 'friends', page: 1 } })).status === 200);

  const soc = await call(social.default, 'GET', { token });
  check('social graph', soc.status === 200 && Array.isArray(soc.body?.friends));
  check('cannot friend self', (await call(social.default, 'POST', { token, body: { action: 'request', tag: meRes.body.profile.gamer_tag } })).status === 400);

  check('student refused admin', (await call(admin.default, 'GET', { token })).status === 403);

  const adminSignIn = await auth.auth.signInWithPassword({ email: 'admin@matharena.app', password: 'arena2026' });
  if (adminSignIn.error) throw adminSignIn.error;
  const adminToken = adminSignIn.data.session.access_token;
  const adminMe = await call(me.default, 'GET', { token: adminToken });
  check('admin bootstrap', adminMe.body?.profile?.is_admin === true, adminMe.body?.profile?.gamer_tag);
  const adminStats = await call(admin.default, 'GET', { token: adminToken });
  check('admin stats', adminStats.status === 200 && adminStats.body?.stats?.players > 0, `${adminStats.body?.stats?.players} players`);
  const created = await call(questionsApi.default, 'POST', {
    token: adminToken,
    body: {
      chapter_id: cur.body.chapters[0].id,
      topic_id: cur.body.chapters[0].topics[0].id,
      difficulty: 'Easy',
      qtype: 'single',
      marks: 4,
      prompt: 'Which of these is a rational number?',
      options: [
        { key: 'A', text: '√2' },
        { key: 'B', text: '3/4' },
        { key: 'C', text: 'π' },
        { key: 'D', text: '√3' },
      ],
      answer: 'B',
      explanation: '3/4 is a ratio of two integers with a non-zero denominator, so it is rational.',
      status: 'draft',
    },
  });
  check('admin creates question', created.status === 201, `#${created.body?.id}`);
  check('admin publishes', (await call(questionsApi.default, 'PUT', { token: adminToken, body: { id: created.body.id, status: 'published' } })).body?.status === 'published');
  check('admin review shows answers', (await call(questionsApi.default, 'GET', { token: adminToken, query: { scope: 'review' } })).body?.questions?.some((q) => 'answer' in q));
  check('admin deletes', (await call(questionsApi.default, 'DELETE', { token: adminToken, body: { id: created.body.id } })).status === 200);

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error('CRASHED', e);
  process.exit(1);
});
