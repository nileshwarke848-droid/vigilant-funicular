import { randomUUID } from 'node:crypto';
import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';
import { loadPool, buildSet } from '../serverlib/grading.js';

const ALLOWED_QUESTION_COUNT = new Set([8, 12, 16]);
const BRACKET_SIZES = new Set([4, 8, 16, 32]);

async function tournamentView(tournamentId, userId) {
  const { data: tournament, error } = await supabase.from('tournaments').select('*').eq('id', tournamentId).maybeSingle();
  if (error) throw error;
  if (!tournament) return null;
  const [{ data: entries, error: entryError }, { data: rounds, error: roundError }] = await Promise.all([
    supabase.from('tournament_entries').select('id,tournament_id,user_id,seed,status,profiles(id,gamer_tag,avatar,rating)').eq('tournament_id', tournamentId).order('seed'),
    supabase.from('tournament_rounds').select('*').eq('tournament_id', tournamentId).order('round_number').order('match_number'),
  ]);
  if (entryError) throw entryError;
  if (roundError) throw roundError;
  return { ...tournament, entries: entries || [], rounds: rounds || [], joined: (entries || []).some((entry) => entry.user_id === userId) };
}

async function startTournament(tournament) {
  const { data: entries, error } = await supabase.from('tournament_entries').select('*').eq('tournament_id', tournament.id).eq('status', 'registered').order('seed');
  if (error) throw error;
  if (!entries || entries.length < 4) return null;
  const maxSeeds = tournament.bracket_size;
  const pool = await loadPool({});
  if (pool.length < tournament.question_count) throw new Error('Not enough published questions to create tournament matches.');
  const bracket = [...entries.slice(0, maxSeeds)];
  for (let i = bracket.length; i < maxSeeds; i += 1) bracket.push(null);
  let matchNumber = 0;
  const firstRound = [];
  for (let i = 0; i < maxSeeds; i += 2) {
    matchNumber += 1;
    const first = bracket[i];
    const second = bracket[i + 1];
    if (first && second) {
      const picked = buildSet(pool, tournament.question_count, 'mixed');
      const { data: match, error: matchError } = await supabase.from('matches').insert({ id: randomUUID(), mode: 'tournament', status: 'waiting', config: { tournamentId: tournament.id, tournamentRound: 1, matchNumber, count: tournament.question_count, durationSec: 480 }, question_ids: picked.map((question) => question.id), created_by: first.user_id }).select('id').single();
      if (matchError) throw matchError;
      const { error: participantError } = await supabase.from('match_participants').insert([{ match_id: match.id, user_id: first.user_id }, { match_id: match.id, user_id: second.user_id }]);
      if (participantError) throw participantError;
      firstRound.push({ tournament_id: tournament.id, round_number: 1, match_number: matchNumber, bracket_a_id: first.id, bracket_b_id: second.id, match_id: match.id });
    } else if (first || second) {
      const bye = first || second;
      firstRound.push({ tournament_id: tournament.id, round_number: 1, match_number: matchNumber, bracket_a_id: first?.id || null, bracket_b_id: second?.id || null, winner_entry_id: bye.id, status: 'completed', completed_at: new Date().toISOString() });
    } else {
      firstRound.push({ tournament_id: tournament.id, round_number: 1, match_number: matchNumber, status: 'waiting' });
    }
  }
  const { error: roundsError } = await supabase.from('tournament_rounds').insert(firstRound);
  if (roundsError) throw roundsError;
  const { data: started, error: startError } = await supabase.from('tournaments').update({ status: 'active', started_at: new Date().toISOString(), participant_count: entries.length }).eq('id', tournament.id).eq('status', 'registration').select('*').maybeSingle();
  if (startError) throw startError;
  return started;
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (req.method === 'GET') {
      const id = String(req.query?.id || '');
      if (id) {
        const tournament = await tournamentView(id, user.id);
        if (!tournament) return bad(res, 'Tournament not found.', 404);
        return res.status(200).json({ tournament });
      }
      const { data, error } = await supabase.from('tournaments').select('id,name,description,status,bracket_size,participant_count,starts_at,registration_deadline,question_count,created_at').in('status', ['registration', 'active', 'completed']).order('starts_at', { ascending: true }).limit(20);
      if (error) throw error;
      return res.status(200).json({ tournaments: data || [] });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const { action } = req.body || {};
    if (action === 'create') {
      const name = String(req.body?.name || '').trim().replace(/\s+/g, ' ').slice(0, 80);
      const description = String(req.body?.description || '').trim().slice(0, 500);
      const bracketSize = Number(req.body?.bracketSize);
      const questionCount = Number(req.body?.questionCount);
      const startsMs = Date.parse(req.body?.startsAt || '');
      const deadlineMs = Date.parse(req.body?.registrationDeadline || '');
      if (name.length < 4 || !BRACKET_SIZES.has(bracketSize) || !ALLOWED_QUESTION_COUNT.has(questionCount) || !Number.isFinite(startsMs) || !Number.isFinite(deadlineMs) || deadlineMs > startsMs || deadlineMs <= Date.now()) return bad(res, 'Check tournament name, bracket, question count, and future registration dates.');
      const startsAt = new Date(startsMs).toISOString();
      const deadline = new Date(deadlineMs).toISOString();
      const { data: tournament, error } = await supabase.from('tournaments').insert({ name, description, created_by: user.id, bracket_size: bracketSize, question_count: questionCount, starts_at: startsAt, registration_deadline: deadline }).select('*').single();
      if (error) throw error;
      return res.status(201).json({ tournament: await tournamentView(tournament.id, user.id) });
    }
    const tournamentId = String(req.body?.tournamentId || '');
    const { data: tournament, error: tournamentError } = await supabase.from('tournaments').select('*').eq('id', tournamentId).maybeSingle();
    if (tournamentError) throw tournamentError;
    if (!tournament) return bad(res, 'Tournament not found.', 404);
    if (action === 'join' || action === 'leave') {
      if (tournament.status !== 'registration' || Date.parse(tournament.registration_deadline) <= Date.now()) return bad(res, 'Registration is closed.', 409);
      if (action === 'join') {
        const { data: existing } = await supabase.from('tournament_entries').select('id').eq('tournament_id', tournamentId).eq('user_id', user.id).maybeSingle();
        if (existing) return bad(res, 'You are already registered.', 409);
        const { count, error: countError } = await supabase.from('tournament_entries').select('id', { count: 'exact', head: true }).eq('tournament_id', tournamentId).eq('status', 'registered');
        if (countError) throw countError;
        if ((count || 0) >= tournament.bracket_size) return bad(res, 'This bracket is full.', 409);
        const { data: profile } = await supabase.from('profiles').select('rating').eq('id', user.id).maybeSingle();
        const { error } = await supabase.from('tournament_entries').insert({ tournament_id: tournamentId, user_id: user.id, seed: (count || 0) + 1, rating_at_entry: profile?.rating || 800 });
        if (error) throw error;
      } else {
        const { error } = await supabase.from('tournament_entries').delete().eq('tournament_id', tournamentId).eq('user_id', user.id).eq('status', 'registered');
        if (error) throw error;
      }
      return res.status(200).json({ tournament: await tournamentView(tournamentId, user.id) });
    }
    if (action === 'start') {
      if (tournament.created_by !== user.id) return bad(res, 'Only the tournament organizer can start it.', 403);
      if (tournament.status !== 'registration') return bad(res, 'This tournament has already started.', 409);
      if (Date.parse(tournament.starts_at) > Date.now()) return bad(res, 'Tournament start time has not arrived yet.', 409);
      const started = await startTournament(tournament);
      if (!started) return bad(res, 'At least four entrants are required to start a tournament.', 409);
      return res.status(200).json({ tournament: await tournamentView(tournamentId, user.id) });
    }
    return bad(res, 'Unknown tournament action.');
  } catch (error) {
    return fail(res, error);
  }
}
