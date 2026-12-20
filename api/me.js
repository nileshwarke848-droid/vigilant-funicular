import supabase from './db-client.js';
import { cors, requireUser, fail, bad, sanitizeTag, getProfile } from '../serverlib/http.js';
import { levelProgress, tierFor } from '../serverlib/game.js';

// Bootstrap admins by verified email. Real RBAC still lives in profiles.is_admin;
// this only seeds the flag the first time that account signs in.
const ADMIN_EMAILS = new Set(['admin@matharena.app', 'admin@matharena.in']);

function withDerived(p) {
  if (!p) return p;
  return {
    ...p,
    accuracy: p.attempts ? Math.round((p.correct_answers / p.attempts) * 1000) / 10 : 0,
    levelProgress: levelProgress(p.xp),
    tier: tierFor(p.rating),
  };
}

async function ensureProfile(user) {
  const existing = await getProfile(user.id);
  if (existing) return existing;

  const email = (user.email || '').toLowerCase();
  const base = sanitizeTag(email.split('@')[0] || 'player') || 'player';
  let tag = base;
  for (let i = 0; i < 40; i += 1) {
    const { data: clash } = await supabase
      .from('profiles')
      .select('id')
      .eq('gamer_tag', tag)
      .maybeSingle();
    if (!clash) break;
    tag = `${base}${Math.floor(Math.random() * 900 + 100)}`;
  }

  const { data, error } = await supabase
    .from('profiles')
    .insert({
      id: user.id,
      gamer_tag: tag,
      avatar: ['🧮', '📐', '🚀', '🦊', '⚡', '🧠', '🎯', '🦁'][Math.floor(Math.random() * 8)],
      is_admin: ADMIN_EMAILS.has(email),
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method === 'GET') {
      const profile = await ensureProfile(user);
      const [{ data: missions }, { data: achievements }, { data: friends }] = await Promise.all([
        supabase
          .from('user_missions')
          .select('*, missions(*)')
          .eq('user_id', user.id)
          .order('id', { ascending: true })
          .limit(12),
        supabase
          .from('user_achievements')
          .select('*, achievements(*)')
          .eq('user_id', user.id)
          .order('earned_at', { ascending: false })
          .limit(20),
        supabase
          .from('friendships')
          .select('requester_id, addressee_id, status')
          .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`),
      ]);
      return res.status(200).json({
        profile: withDerived(profile),
        missions: missions || [],
        achievements: achievements || [],
        friends: friends || [],
      });
    }

    if (req.method === 'PATCH') {
      const profile = await ensureProfile(user);
      const { gamer_tag, avatar, bio, school_class } = req.body || {};
      const patch = {};

      if (gamer_tag !== undefined) {
        const tag = sanitizeTag(gamer_tag);
        if (tag.length < 3) return bad(res, 'Gamer tag needs at least 3 characters.');
        if (tag.length > 18) return bad(res, 'Gamer tag is limited to 18 characters.');
        if (!/^[a-z0-9_]+$/.test(tag)) return bad(res, 'Use only letters, numbers and underscores.');
        if (tag !== profile.gamer_tag) {
          const { data: clash } = await supabase
            .from('profiles')
            .select('id')
            .eq('gamer_tag', tag)
            .neq('id', user.id)
            .maybeSingle();
          if (clash) return bad(res, 'That gamer tag is already taken.');
        }
        patch.gamer_tag = tag;
      }
      if (avatar !== undefined) {
        const a = String(avatar).slice(0, 8);
        if (!a) return bad(res, 'Pick an avatar.');
        patch.avatar = a;
      }
      if (bio !== undefined) patch.bio = String(bio).slice(0, 160);
      if (school_class !== undefined) {
        const n = Number(school_class);
        if (!Number.isInteger(n) || n < 6 || n > 12) return bad(res, 'Class must be between 6 and 12.');
        patch.school_class = n;
      }

      if (!Object.keys(patch).length) return bad(res, 'Nothing to update.');
      const { data, error } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', user.id)
        .select('*')
        .single();
      if (error) throw error;
      return res.status(200).json({ profile: withDerived(data) });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return fail(res, err);
  }
}
