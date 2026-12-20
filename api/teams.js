import { randomUUID } from 'node:crypto';
import supabase from './db-client.js';
import { cors, requireUser, fail, bad } from '../serverlib/http.js';
import { istWeekKey, tierFor } from '../serverlib/game.js';
import { weeklySkillBoard } from '../serverlib/weekly-score.js';

function cleanName(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').slice(0, 32);
}

async function getTeam(id, userId) {
  const { data: membership, error } = await supabase.from('team_memberships').select('team_id,role').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (membership) id = membership.team_id;
  if (!id) return null;
  const { data: team, error: teamError } = await supabase.from('teams').select('*').eq('id', id).maybeSingle();
  if (teamError) throw teamError;
  if (!team) return null;
  const { data: members, error: membersError } = await supabase.from('team_memberships').select('user_id,role,joined_at,profiles(id,gamer_tag,avatar,rating)').eq('team_id', team.id).order('joined_at');
  if (membersError) throw membersError;
  const weekKey = istWeekKey();
  const { data: weekly, error: weeklyError } = await supabase.from('team_weekly_stats').select('points,qualified_members,week_key').eq('team_id', team.id).eq('week_key', weekKey).maybeSingle();
  if (weeklyError) throw weeklyError;
  return { ...team, members: members || [], weekly: weekly || { points: 0, qualified_members: 0, week_key: weekKey }, role: membership?.role || null };
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (req.method === 'GET') {
      const own = await getTeam(null, user.id);
      if (req.query?.id) {
        const other = await getTeam(String(req.query.id), user.id);
        if (!other) return bad(res, 'Team not found.', 404);
        if (other.id !== own?.id) {
          const { data: member } = await supabase.from('team_memberships').select('user_id').eq('team_id', other.id).eq('user_id', user.id).maybeSingle();
          if (!member) return bad(res, 'Join this team to view its roster.', 403);
        }
        return res.status(200).json({ team: other });
      }
      const { data: teams, error } = await supabase.from('teams').select('id,name,tag,description,created_at').eq('is_open', true).order('created_at', { ascending: false }).limit(20);
      if (error) throw error;
      return res.status(200).json({ team: own, teams: teams || [] });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const { action } = req.body || {};
    if (action === 'create') {
      const name = cleanName(req.body?.name);
      const tag = String(req.body?.tag || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
      const description = String(req.body?.description || '').trim().slice(0, 240);
      if (name.length < 3 || tag.length < 2) return bad(res, 'Enter a team name (3+ characters) and a 2–5 character tag.');
      const { data: existing } = await supabase.from('team_memberships').select('team_id').eq('user_id', user.id).maybeSingle();
      if (existing) return bad(res, 'Leave your current team before creating another.', 409);
      const { data: team, error } = await supabase.from('teams').insert({ name, tag, description, owner_id: user.id }).select('*').single();
      if (error) throw error;
      const { error: memberError } = await supabase.from('team_memberships').insert({ team_id: team.id, user_id: user.id, role: 'leader' });
      if (memberError) {
        await supabase.from('teams').delete().eq('id', team.id);
        throw memberError;
      }
      const full = await getTeam(team.id, user.id);
      return res.status(201).json({ team: full });
    }
    if (action === 'join') {
      const teamId = String(req.body?.teamId || '');
      const [{ data: existing }, { data: team }] = await Promise.all([
        supabase.from('team_memberships').select('team_id').eq('user_id', user.id).maybeSingle(),
        supabase.from('teams').select('id,is_open').eq('id', teamId).maybeSingle(),
      ]);
      if (existing) return bad(res, 'You are already in a team.', 409);
      if (!team || !team.is_open) return bad(res, 'This team is not accepting members.', 404);
      const { count, error: countError } = await supabase.from('team_memberships').select('user_id', { count: 'exact', head: true }).eq('team_id', teamId);
      if (countError) throw countError;
      if ((count || 0) >= 20) return bad(res, 'This team is full.', 409);
      const { error } = await supabase.from('team_memberships').insert({ team_id: teamId, user_id: user.id, role: 'member' });
      if (error) throw error;
      return res.status(200).json({ team: await getTeam(teamId, user.id) });
    }
    if (action === 'leave') {
      const current = await getTeam(null, user.id);
      if (!current) return bad(res, 'You are not in a team.', 409);
      if (current.role === 'leader') {
        if (current.members.length > 1) return bad(res, 'Transfer leadership before leaving a team with other members.');
        const { error } = await supabase.from('teams').delete().eq('id', current.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('team_memberships').delete().eq('team_id', current.id).eq('user_id', user.id);
        if (error) throw error;
      }
      return res.status(200).json({ ok: true });
    }
    if (action === 'kick' || action === 'transfer') {
      const current = await getTeam(null, user.id);
      if (!current || current.role !== 'leader') return bad(res, 'Only the team leader can do that.', 403);
      const targetId = String(req.body?.userId || '');
      if (targetId === user.id) return bad(res, 'Use leave team to remove yourself.');
      const { data: target } = await supabase.from('team_memberships').select('*').eq('team_id', current.id).eq('user_id', targetId).maybeSingle();
      if (!target) return bad(res, 'That player is not on your team.', 404);
      if (action === 'kick') {
        const { error } = await supabase.from('team_memberships').delete().eq('team_id', current.id).eq('user_id', targetId);
        if (error) throw error;
      } else {
        const { error: oldError } = await supabase.from('team_memberships').update({ role: 'member' }).eq('team_id', current.id).eq('user_id', user.id);
        if (oldError) throw oldError;
        const { error: teamError } = await supabase.from('teams').update({ owner_id: targetId }).eq('id', current.id);
        if (teamError) throw teamError;
        const { error: newError } = await supabase.from('team_memberships').update({ role: 'leader' }).eq('team_id', current.id).eq('user_id', targetId);
        if (newError) throw newError;
      }
      return res.status(200).json({ team: await getTeam(current.id, user.id) });
    }
    if (action === 'refreshWeekly') {
      const current = await getTeam(null, user.id);
      if (!current || current.role !== 'leader') return bad(res, 'Only the team leader can refresh team standings.', 403);
      const weekKey = istWeekKey();
      const [{ data: members, error: memberError }, board] = await Promise.all([
        supabase.from('team_memberships').select('user_id').eq('team_id', current.id),
        weeklySkillBoard(weekKey),
      ]);
      if (memberError) throw memberError;
      const ids = new Set((members || []).map((member) => member.user_id));
      const qualified = board.filter((row) => ids.has(row.id));
      const weeklyScore = qualified.reduce((sum, row) => sum + row.skillScore, 0);
      const { error } = await supabase.from('team_weekly_stats').upsert({ team_id: current.id, week_key: weekKey, points: weeklyScore, qualified_members: qualified.length }, { onConflict: 'team_id,week_key' });
      if (error) throw error;
      return res.status(200).json({ team: await getTeam(current.id, user.id) });
    }
    if (action === 'toggleOpen') {
      const current = await getTeam(null, user.id);
      if (!current || current.role !== 'leader') return bad(res, 'Only the team leader can change team recruiting.', 403);
      const { data, error } = await supabase.from('teams').update({ is_open: Boolean(req.body?.isOpen) }).eq('id', current.id).select('*').single();
      if (error) throw error;
      return res.status(200).json({ team: { ...current, is_open: data.is_open } });
    }
    return bad(res, 'Unknown team action.');
  } catch (error) {
    return fail(res, error);
  }
}
