import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';
import { tierFor } from '../serverlib/game.js';

const SAFE = 'id, gamer_tag, avatar, rating, xp, level, attempts, correct_answers';

function publicProfile(row) {
  if (!row) return null;
  return { ...row, tier: tierFor(row.rating) };
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method === 'GET') {
      const { data: links } = await supabase
        .from('friendships')
        .select('*')
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
        .order('created_at', { ascending: false });

      const friends = [];
      const incoming = [];
      const outgoing = [];
      for (const l of links || []) {
        if (l.status !== 'accepted') {
          if (l.status === 'pending') {
            (l.addressee_id === user.id ? incoming : outgoing).push(l);
          }
          continue;
        }
        friends.push(l);
      }

      const { data: duelInvitations, error: duelError } = await supabase
        .from('match_invitations')
        .select('id,match_id,inviter_id,invitee_id,status,created_at,expires_at')
        .or(`inviter_id.eq.${user.id},invitee_id.eq.${user.id}`)
        .in('status', ['pending', 'accepted'])
        .order('created_at', { ascending: false })
        .limit(30);
      if (duelError) throw duelError;
      const ids = [
        ...friends.map((f) => (f.requester_id === user.id ? f.addressee_id : f.requester_id)),
        ...incoming.map((f) => f.requester_id),
        ...(duelInvitations || []).map((invitation) => invitation.inviter_id === user.id ? invitation.invitee_id : invitation.inviter_id),
      ];
      const { data: people } = ids.length
        ? await supabase.from('profiles').select(SAFE).in('id', ids)
        : { data: [] };
      const byId = new Map((people || []).map((p) => [p.id, publicProfile(p)]));

      const { data: suggestions } = await supabase
        .from('profiles')
        .select(SAFE)
        .neq('id', user.id)
        .order('rating', { ascending: false })
        .limit(6);

      return res.status(200).json({
        friends: friends
          .map((f) => ({
            friendshipId: f.id,
            user: byId.get(f.requester_id === user.id ? f.addressee_id : f.requester_id),
          }))
          .filter((f) => f.user),
        incoming: incoming
          .map((f) => ({ friendshipId: f.id, user: byId.get(f.requester_id) }))
          .filter((f) => f.user),
        outgoing: outgoing.length,
        incomingDuels: (duelInvitations || []).filter((invitation) => invitation.invitee_id === user.id).map((invitation) => ({
          id: invitation.id,
          matchId: invitation.match_id,
          status: invitation.status === 'pending' && new Date(invitation.expires_at).getTime() < Date.now() ? 'expired' : invitation.status,
          createdAt: invitation.created_at,
          expiresAt: invitation.expires_at,
          player: byId.get(invitation.inviter_id),
        })),
        outgoingDuels: (duelInvitations || []).filter((invitation) => invitation.inviter_id === user.id).map((invitation) => ({
          id: invitation.id,
          matchId: invitation.match_id,
          status: invitation.status === 'pending' && new Date(invitation.expires_at).getTime() < Date.now() ? 'expired' : invitation.status,
          createdAt: invitation.created_at,
          expiresAt: invitation.expires_at,
          player: byId.get(invitation.invitee_id),
        })),
        suggestions: (suggestions || []).map(publicProfile),
      });
    }

    if (req.method === 'POST') {
      const { action, tag, friendshipId, reason, detail } = req.body || {};

      if (action === 'request') {
        const clean = String(tag || '')
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, '');
        if (!clean) return bad(res, 'Enter a gamer tag.');
        const { data: target } = await supabase
          .from('profiles')
          .select('id')
          .eq('gamer_tag', clean)
          .maybeSingle();
        if (!target) return bad(res, 'No player with that gamer tag.', 404);
        if (target.id === user.id) return bad(res, 'You cannot add yourself.');

        const { data: existing } = await supabase
          .from('friendships')
          .select('*')
          .or(
            `and(requester_id.eq.${user.id},addressee_id.eq.${target.id}),and(requester_id.eq.${target.id},addressee_id.eq.${user.id})`
          )
          .maybeSingle();
        if (existing) {
          if (existing.status === 'blocked') return bad(res, 'Unable to send a request to that player.');
          return res.status(409).json({ error: 'A request already exists between you two.' });
        }
        const { error } = await supabase.from('friendships').insert({
          requester_id: user.id,
          addressee_id: target.id,
          status: 'pending',
        });
        if (error) throw error;
        return res.status(201).json({ ok: true });
      }

      if (action === 'accept' || action === 'reject' || action === 'remove') {
        const id = Number(friendshipId);
        if (!id) return bad(res, 'friendshipId is required.');
        const { data: row } = await supabase
          .from('friendships')
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (!row) return bad(res, 'Request not found.', 404);
        if (row.requester_id !== user.id && row.addressee_id !== user.id) {
          return bad(res, 'Not your request.', 403);
        }
        if (action === 'remove') {
          await supabase.from('friendships').delete().eq('id', id);
          return res.status(200).json({ ok: true });
        }
        if (row.addressee_id !== user.id) return bad(res, 'Only the recipient can respond.', 403);
        await supabase
          .from('friendships')
          .update({ status: action === 'accept' ? 'accepted' : 'rejected', responded_at: new Date().toISOString() })
          .eq('id', id);
        return res.status(200).json({ ok: true });
      }

      if (action === 'block') {
        const clean = String(tag || '')
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, '');
        const { data: target } = await supabase
          .from('profiles')
          .select('id')
          .eq('gamer_tag', clean)
          .maybeSingle();
        if (!target) return bad(res, 'Player not found.', 404);
        await supabase
          .from('friendships')
          .update({ status: 'blocked' })
          .or(
            `and(requester_id.eq.${user.id},addressee_id.eq.${target.id}),and(requester_id.eq.${target.id},addressee_id.eq.${user.id})`
          );
        await supabase.from('friendships').upsert(
          {
            requester_id: user.id,
            addressee_id: target.id,
            status: 'blocked',
          },
          { onConflict: 'requester_id,addressee_id' }
        );
        return res.status(200).json({ ok: true });
      }

      if (action === 'report') {
        const clean = String(tag || '')
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, '');
        const r = String(reason || '').slice(0, 60);
        const d = String(detail || '').slice(0, 400);
        if (!clean || !r) return bad(res, 'Pick a player and a reason.');
        const { data: target } = await supabase
          .from('profiles')
          .select('id')
          .eq('gamer_tag', clean)
          .maybeSingle();
        if (!target) return bad(res, 'Player not found.', 404);
        if (target.id === user.id) return bad(res, 'You cannot report yourself.');
        const { error } = await supabase.from('reports').insert({
          reporter_id: user.id,
          target_id: target.id,
          reason: r,
          detail: d,
          status: 'open',
        });
        if (error) throw error;
        return res.status(201).json({ ok: true });
      }

      return bad(res, 'Unknown action.');
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return fail(res, err);
  }
}
