import { randomUUID } from 'node:crypto';
import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';
import { loadPool, buildSet } from '../serverlib/grading.js';
import { publicQuestion, gradeAnswer } from '../serverlib/game.js';

function makeCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

async function friendIds(userId) {
  const { data } = await supabase
    .from('friendships')
    .select('requester_id, addressee_id, status')
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
    .eq('status', 'accepted');
  return new Set(
    (data || []).map((f) => (f.requester_id === userId ? f.addressee_id : f.requester_id))
  );
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method === 'GET') {
      const single = req.query?.id;
      if (single) {
        const { data: match, error } = await supabase
          .from('matches')
          .select('*')
          .eq('id', single)
          .maybeSingle();
        if (error) throw error;
        if (!match) return bad(res, 'Match not found.', 404);
        const { data: parts } = await supabase
          .from('match_participants')
          .select('*, profiles(gamer_tag, avatar)')
          .eq('match_id', single);
        const mine = (parts || []).find((p) => p.user_id === user.id);
        if (!mine && match.created_by !== user.id) return bad(res, 'Match not found.', 404);
        const ids = Array.isArray(match.question_ids) ? match.question_ids : [];
        const { data: questions } = await supabase
          .from('questions')
          .select('*')
          .in('id', ids);
        return res.status(200).json({
          match,
          participants: parts || [],
          questions: (questions || []).map(publicQuestion),
        });
      }
      const { data: raw, error } = await supabase
        .from('matches')
        .select('*, match_participants(*, profiles(gamer_tag, avatar, rating))')
        .or(`created_by.eq.${user.id}`)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      const { data: parts } = await supabase
        .from('match_participants')
        .select('match_id')
        .eq('user_id', user.id);
      const joined = new Set((parts || []).map((p) => p.match_id));
      const rows = (raw || []).filter((m) => m.created_by === user.id || joined.has(m.id));
      return res.status(200).json({ matches: rows });
    }

    if (req.method === 'POST') {
      const { action } = req.body || {};

      if (action === 'startTournamentMatch') {
        const matchId = String(req.body.matchId || '');
        const { data: match, error: matchError } = await supabase.from('matches').select('*').eq('id', matchId).maybeSingle();
        if (matchError) throw matchError;
        if (!match || match.mode !== 'tournament' || !match.config?.tournamentId) return bad(res, 'Tournament match not found.', 404);
        const { data: participant } = await supabase.from('match_participants').select('id').eq('match_id', matchId).eq('user_id', user.id).maybeSingle();
        if (!participant) return bad(res, 'You are not entered in this tournament match.', 403);
        if (match.status === 'waiting') {
          const { error: startError } = await supabase.from('matches').update({ status: 'active', started_at: new Date().toISOString() }).eq('id', matchId).eq('status', 'waiting');
          if (startError) throw startError;
        }
        const { data: activeMatch, error: activeError } = await supabase.from('matches').select('*').eq('id', matchId).single();
        if (activeError) throw activeError;
        const { data: questions, error: questionError } = await supabase.from('questions').select('*').in('id', activeMatch.question_ids || []);
        if (questionError) throw questionError;
        const byId = new Map((questions || []).map((question) => [question.id, question]));
        return res.status(200).json({ match: activeMatch, questions: (activeMatch.question_ids || []).map((questionId) => byId.get(questionId)).filter(Boolean).map(publicQuestion) });
      }

      if (action === 'acceptDuel' || action === 'rejectDuel') {
        const matchId = String(req.body.matchId || '');
        if (!matchId) return bad(res, 'matchId is required.');
        const { data: invitation, error: inviteError } = await supabase
          .from('match_invitations')
          .select('*')
          .eq('match_id', matchId)
          .eq('invitee_id', user.id)
          .maybeSingle();
        if (inviteError) throw inviteError;
        if (!invitation) return bad(res, 'Challenge not found.', 404);
        if (invitation.status !== 'pending') return bad(res, 'This challenge has already been answered.', 409);
        if (new Date(invitation.expires_at).getTime() < Date.now()) {
          await supabase.from('match_invitations').update({ status: 'expired' }).eq('id', invitation.id);
          await supabase.from('matches').update({ status: 'cancelled' }).eq('id', matchId);
          return bad(res, 'This challenge has expired.', 410);
        }
        if (action === 'rejectDuel') {
          await supabase.from('match_invitations').update({ status: 'rejected', responded_at: new Date().toISOString() }).eq('id', invitation.id);
          await supabase.from('matches').update({ status: 'cancelled' }).eq('id', matchId);
          return res.status(200).json({ ok: true });
        }
        const { data: claimed, error: claimError } = await supabase
          .from('match_invitations')
          .update({ status: 'accepted', responded_at: new Date().toISOString() })
          .eq('id', invitation.id)
          .eq('status', 'pending')
          .select('*')
          .maybeSingle();
        if (claimError) throw claimError;
        if (!claimed) return bad(res, 'This challenge has already been answered.', 409);
        const { data: profile } = await supabase.from('profiles').select('rating').eq('id', user.id).maybeSingle();
        const { error: participantError } = await supabase.from('match_participants').insert({
          match_id: matchId,
          user_id: user.id,
          rating_before: profile?.rating ?? 800,
        });
        if (participantError) {
          await supabase.from('match_invitations').update({ status: 'pending', responded_at: null }).eq('id', invitation.id);
          throw participantError;
        }
        const { data: match, error: matchError } = await supabase.from('matches').update({ status: 'active', started_at: new Date().toISOString() }).eq('id', matchId).select('*').single();
        if (matchError) throw matchError;
        const { data: questions, error: questionError } = await supabase.from('questions').select('*').in('id', match.question_ids || []);
        if (questionError) throw questionError;
        const byId = new Map((questions || []).map((question) => [question.id, question]));
        return res.status(200).json({ match, questions: (match.question_ids || []).map((id) => byId.get(id)).filter(Boolean).map(publicQuestion) });
      }

      if (action === 'join') {
        const code = String(req.body.code || '').trim().toUpperCase();
        if (!code) return bad(res, 'Enter a room code.');
        const { data: match, error } = await supabase
          .from('matches')
          .select('*')
          .eq('room_code', code)
          .maybeSingle();
        if (error) throw error;
        if (!match) return bad(res, 'No room with that code.', 404);
        if (match.status !== 'waiting' && match.status !== 'active') {
          return bad(res, 'That room has already finished.');
        }
        const { data: existing } = await supabase
          .from('match_participants')
          .select('id')
          .eq('match_id', match.id)
          .eq('user_id', user.id)
          .maybeSingle();
        if (existing) return res.status(200).json({ match, joined: true });

        const { data: prof } = await supabase
          .from('profiles')
          .select('rating')
          .eq('id', user.id)
          .maybeSingle();
        const { error: e2 } = await supabase.from('match_participants').insert({
          match_id: match.id,
          user_id: user.id,
          rating_before: prof?.rating ?? 800,
        });
        if (e2) throw e2;
        const { data: fresh } = await supabase
          .from('matches')
          .select('*')
          .eq('id', match.id)
          .maybeSingle();
        return res.status(200).json({ match: fresh, joined: true });
      }

      const { mode, opponentId, config } = req.body || {};
      if (!['ranked', 'duel', 'room'].includes(mode)) return bad(res, 'Unknown match mode.');

      const cfg = config || {};
      const count = Math.min(25, Math.max(3, Number(cfg.count) || (mode === 'ranked' ? 10 : 8)));
      const pool = await loadPool({
        chapterId: cfg.chapterId ? Number(cfg.chapterId) : null,
        topicId: cfg.topicId ? Number(cfg.topicId) : null,
        difficulty: cfg.difficulty && cfg.difficulty !== 'mixed' ? cfg.difficulty : null,
      });
      if (pool.length < count) {
        return bad(res, `Not enough published questions for that setup (${pool.length} available).`);
      }
      const picked = buildSet(pool, count, 'mixed');

      let opponent = null;
      if (mode === 'duel') {
        if (!opponentId) return bad(res, 'Pick a friend to duel.');
        const mates = await friendIds(user.id);
        if (!mates.has(opponentId)) return bad(res, 'You can only duel accepted friends.');
        const { data: op } = await supabase
          .from('profiles')
          .select('id, gamer_tag, avatar, rating')
          .eq('id', opponentId)
          .maybeSingle();
        if (!op) return bad(res, 'Opponent not found.', 404);
        opponent = op;
      }

      const { data: me } = await supabase
        .from('profiles')
        .select('rating')
        .eq('id', user.id)
        .maybeSingle();

      const matchId = randomUUID();
      const { data: match, error } = await supabase
        .from('matches')
        .insert({
          id: matchId,
          mode,
          status: mode === 'duel' ? 'waiting' : 'active',
          config: { ...cfg, count, durationSec: mode === 'ranked' ? 480 : 420 },
          question_ids: picked.map((q) => q.id),
          created_by: user.id,
          room_code: mode === 'room' ? makeCode() : null,
          started_at: mode === 'duel' ? null : new Date().toISOString(),
        })
        .select('*')
        .single();
      if (error) throw error;

      const participants = [{ match_id: matchId, user_id: user.id, rating_before: me?.rating ?? 800 }];
      if (opponent && mode !== 'duel') {
        participants.push({ match_id: matchId, user_id: opponent.id, rating_before: opponent.rating ?? 800 });
      }
      const { error: ep } = await supabase.from('match_participants').insert(participants);
      if (ep) throw ep;
      if (mode === 'duel') {
        const { error: inviteCreateError } = await supabase.from('match_invitations').insert({
          match_id: matchId,
          inviter_id: user.id,
          invitee_id: opponent.id,
        });
        if (inviteCreateError) {
          await supabase.from('matches').update({ status: 'cancelled' }).eq('id', matchId);
          throw inviteCreateError;
        }
      }

      return res.status(201).json({ match, opponent });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return fail(res, err);
  }
}
