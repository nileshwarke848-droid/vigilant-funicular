import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const { data: me } = await supabase
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .maybeSingle();
    if (!me?.is_admin) return bad(res, 'Administrator access required.', 403);

    if (req.method === 'GET') {
      const scope = String(req.query?.scope || 'stats');

      if (scope === 'reports') {
        const { data, error } = await supabase
          .from('reports')
          .select('*, reporter:profiles!reports_reporter_id_fkey(gamer_tag), target:profiles!reports_target_id_fkey(gamer_tag)')
          .order('created_at', { ascending: false })
          .limit(100);
        if (error) throw error;
        return res.status(200).json({ reports: data || [] });
      }

      const [profiles, questions, sessions, reports, missions] = await Promise.all([
        supabase.from('profiles').select('id, is_admin', { count: 'exact', head: true }),
        supabase.from('questions').select('id, status', { count: 'exact' }),
        supabase.from('practice_sessions').select('id', { count: 'exact', head: true }),
        supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'open'),
        supabase.from('missions').select('id, active', { count: 'exact' }),
      ]);

      const qRows = questions.data || [];
      const byStatus = qRows.reduce((acc, q) => {
        acc[q.status] = (acc[q.status] || 0) + 1;
        return acc;
      }, {});

      const { data: recent } = await supabase
        .from('profiles')
        .select('id, gamer_tag, avatar, rating, xp, level, attempts, created_at, is_admin')
        .order('created_at', { ascending: false })
        .limit(8);

      const { data: top } = await supabase
        .from('profiles')
        .select('gamer_tag, avatar, rating, level, xp')
        .order('rating', { ascending: false })
        .limit(5);

      return res.status(200).json({
        stats: {
          players: profiles.count || 0,
          sessions: sessions.count || 0,
          openReports: reports.count || 0,
          missions: missions.data?.filter((m) => m.active).length || 0,
          questions: {
            total: qRows.length,
            published: byStatus.published || 0,
            draft: byStatus.draft || 0,
            archived: byStatus.archived || 0,
          },
        },
        recentPlayers: recent || [],
        topPlayers: top || [],
      });
    }

    if (req.method === 'PATCH') {
      const { reportId, status } = req.body || {};
      if (!['open', 'reviewed', 'dismissed', 'actioned'].includes(status)) {
        return bad(res, 'Invalid report status.');
      }
      const { error } = await supabase
        .from('reports')
        .update({ status, resolved_at: new Date().toISOString() })
        .eq('id', Number(reportId));
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'POST') {
      const { makeAdminId, revokeAdminId } = req.body || {};
      const target = makeAdminId || revokeAdminId;
      if (!target) return bad(res, 'Provide a player id.');
      if (target === user.id && revokeAdminId) return bad(res, 'You cannot revoke your own admin access.');
      const { error } = await supabase
        .from('profiles')
        .update({ is_admin: Boolean(makeAdminId) })
        .eq('id', target);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return fail(res, err);
  }
}
