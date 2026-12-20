import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';
import { loadPool, buildSet } from '../serverlib/grading.js';

async function advance(tournamentId, roundNumber) {
  const { data: rounds, error } = await supabase.from('tournament_rounds').select('*').eq('tournament_id', tournamentId).eq('round_number', roundNumber);
  if (error) throw error;
  if (!rounds?.length || rounds.some((round) => round.status !== 'completed' || !round.winner_entry_id)) return;
  const { data: tournament, error: tournamentError } = await supabase.from('tournaments').select('*').eq('id', tournamentId).single();
  if (tournamentError) throw tournamentError;
  if (rounds.length === 1) {
    await supabase.from('tournaments').update({ status: 'completed', completed_at: new Date().toISOString(), winner_entry_id: rounds[0].winner_entry_id }).eq('id', tournamentId);
    await supabase.from('tournament_entries').update({ status: 'eliminated' }).eq('tournament_id', tournamentId).neq('id', rounds[0].winner_entry_id);
    await supabase.from('tournament_entries').update({ status: 'winner' }).eq('id', rounds[0].winner_entry_id);
    return;
  }
  const nextRound = roundNumber + 1;
  const pool = await loadPool({});
  if (pool.length < tournament.question_count) throw new Error('Not enough published questions to create the next tournament round.');
  const nextRows = [];
  const winners = [];
  for (let index = 0; index < rounds.length; index += 2) {
    const a = rounds[index].winner_entry_id;
    const b = rounds[index + 1]?.winner_entry_id || null;
    const matchNumber = index / 2 + 1;
    winners.push(a);
    if (b) winners.push(b);
    if (b) {
      const { data: entries, error: entriesError } = await supabase.from('tournament_entries').select('*').in('id', [a, b]);
      if (entriesError) throw entriesError;
      const first = entries.find((entry) => entry.id === a);
      const second = entries.find((entry) => entry.id === b);
      const picked = buildSet(pool, tournament.question_count, 'mixed');
      const { data: match, error: matchError } = await supabase.from('matches').insert({ mode: 'tournament', status: 'waiting', config: { tournamentId, tournamentRound: nextRound, matchNumber, count: tournament.question_count, durationSec: 480 }, question_ids: picked.map((question) => question.id), created_by: first.user_id }).select('id').single();
      if (matchError) throw matchError;
      const { error: participantsError } = await supabase.from('match_participants').insert([{ match_id: match.id, user_id: first.user_id }, { match_id: match.id, user_id: second.user_id }]);
      if (participantsError) throw participantsError;
      nextRows.push({ tournament_id: tournamentId, round_number: nextRound, match_number: matchNumber, bracket_a_id: a, bracket_b_id: b, match_id: match.id });
      await supabase.from('tournament_entries').update({ status: 'active' }).in('id', [a, b]);
    } else {
      nextRows.push({ tournament_id: tournamentId, round_number: nextRound, match_number: matchNumber, bracket_a_id: a, winner_entry_id: a, status: 'completed', completed_at: new Date().toISOString() });
    }
  }
  const winnerIds = new Set(winners);
  const { data: allEntries, error: allError } = await supabase.from('tournament_entries').select('id').eq('tournament_id', tournamentId).in('status', ['active','registered']);
  if (allError) throw allError;
  const loserIds = (allEntries || []).map((entry) => entry.id).filter((id) => !winnerIds.has(id));
  if (loserIds.length) await supabase.from('tournament_entries').update({ status: 'eliminated' }).in('id', loserIds);
  if (nextRows.length) {
    const { error: insertError } = await supabase.from('tournament_rounds').insert(nextRows);
    if (insertError) throw insertError;
  }
  if (nextRows.every((round) => round.status === 'completed')) await advance(tournamentId, nextRound);
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const { roundId } = req.body || {};
    if (!roundId) return bad(res, 'roundId is required.');
    const { data: round, error } = await supabase.from('tournament_rounds').select('*,tournaments(status,created_by)').eq('id', roundId).maybeSingle();
    if (error) throw error;
    if (!round || round.tournaments?.status !== 'active') return bad(res, 'Round not found or tournament is not active.', 404);
    let winnerEntryId = round.winner_entry_id;
    if (round.match_id) {
      const { data: matchParticipants } = await supabase.from('match_participants').select('user_id,is_winner').eq('match_id', round.match_id);
      const winnerParticipant = (matchParticipants || []).find((participant) => participant.is_winner);
      if (winnerParticipant) {
        const { data: winningEntry } = await supabase.from('tournament_entries').select('id').eq('tournament_id', round.tournament_id).eq('user_id', winnerParticipant.user_id).maybeSingle();
        winnerEntryId = winningEntry?.id;
      }
    }
    if (!winnerEntryId) return bad(res, 'This match has no verified winner yet. Exact ties must be replayed.', 409);
    if (![round.bracket_a_id, round.bracket_b_id].includes(winnerEntryId)) return bad(res, 'Winner must be one of the two entrants.');
    if (round.status === 'completed') return bad(res, 'This round has already been completed.', 409);
    const { data: callerEntry } = await supabase.from('tournament_entries').select('id').eq('tournament_id', round.tournament_id).eq('user_id', user.id).maybeSingle();
    if (!callerEntry || (callerEntry.id !== round.bracket_a_id && callerEntry.id !== round.bracket_b_id && round.tournaments.created_by !== user.id)) return bad(res, 'Only an entrant or the organizer can record the result.', 403);
    if (round.match_id) {
      const { data: match } = await supabase.from('matches').select('status').eq('id', round.match_id).maybeSingle();
      if (match?.status !== 'completed') return bad(res, 'Both players must finish their match before recording a winner.', 409);
      const { data: winner } = await supabase.from('tournament_entries').select('user_id').eq('id', winnerEntryId).single();
      const { data: winnerParticipant } = await supabase.from('match_participants').select('is_winner').eq('match_id', round.match_id).eq('user_id', winner.user_id).single();
      if (!winnerParticipant?.is_winner) return bad(res, 'Winner must match the verified match result.');
    } else if (round.bracket_a_id && round.bracket_b_id) return bad(res, 'Only an automatic bye can be recorded without a match.');
    const { data: updated, error: updateError } = await supabase.from('tournament_rounds').update({ winner_entry_id: winnerEntryId, status: 'completed', completed_at: new Date().toISOString() }).eq('id', roundId).eq('status', 'waiting').select('*').maybeSingle();
    if (updateError) throw updateError;
    if (!updated) return bad(res, 'This round has already been recorded.', 409);
    await advance(round.tournament_id, round.round_number);
    return res.status(200).json({ ok: true });
  } catch (error) {
    return fail(res, error);
  }
}
