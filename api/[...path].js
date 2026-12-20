const routes = {
  achievements: () => import('../serverlib/handlers/achievements.js'),
  admin: () => import('../serverlib/handlers/admin.js'),
  curriculum: () => import('../serverlib/handlers/curriculum.js'),
  'daily-challenge': () => import('../serverlib/handlers/daily-challenge.js'),
  dashboard: () => import('../serverlib/handlers/dashboard.js'),
  leaderboard: () => import('../serverlib/handlers/leaderboard.js'),
  leagues: () => import('../serverlib/handlers/leagues.js'),
  lessons: () => import('../serverlib/handlers/lessons.js'),
  'match-submit': () => import('../serverlib/handlers/match-submit.js'),
  matches: () => import('../serverlib/handlers/matches.js'),
  me: () => import('../serverlib/handlers/me.js'),
  missions: () => import('../serverlib/handlers/missions.js'),
  mistakes: () => import('../serverlib/handlers/mistakes.js'),
  profile: () => import('../serverlib/handlers/profile.js'),
  questions: () => import('../serverlib/handlers/questions.js'),
  seasons: () => import('../serverlib/handlers/seasons.js'),
  'session-answer': () => import('../serverlib/handlers/session-answer.js'),
  'session-submit': () => import('../serverlib/handlers/session-submit.js'),
  sessions: () => import('../serverlib/handlers/sessions.js'),
  social: () => import('../serverlib/handlers/social.js'),
  'team-leaderboard': () => import('../serverlib/handlers/team-leaderboard.js'),
  teams: () => import('../serverlib/handlers/teams.js'),
  'tournament-submit': () => import('../serverlib/handlers/tournament-submit.js'),
  tournaments: () => import('../serverlib/handlers/tournaments.js'),
};

export default async function handler(req, res) {
  const pathname = new URL(req.url, 'https://math-arena.invalid').pathname;
  const routeName = pathname.replace(/^\/api\/?/, '').split('/')[0];
  const loadRoute = routes[routeName];
  if (!loadRoute) {
    res.status(404).json({ error: 'API route not found.' });
    return;
  }

  try {
    const route = await loadRoute();
    return await route.default(req, res);
  } catch (error) {
    console.error(`API handler failed for ${routeName}:`, error);
    res.status(500).json({ error: 'Internal server error.' });
  }
}
