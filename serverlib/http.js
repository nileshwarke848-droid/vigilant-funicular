import supabase from '../api/db-client.js';

export function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

export function opts(res) {
  cors(res);
  return res.status(204).end();
}

export async function requireUser(req, res) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    res.status(401).json({ error: 'Sign in to continue.' });
    return null;
  }
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    res.status(401).json({ error: 'Your session expired. Please sign in again.' });
    return null;
  }
  return data.user;
}

export async function getProfile(userId) {
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  return data;
}

export function fail(res, err) {
  console.error('[api]', err);
  const msg = typeof err === 'string' ? err : err?.message || 'Something went wrong.';
  res.status(500).json({ error: msg });
}

export function bad(res, msg, code = 400) {
  res.status(code).json({ error: msg });
}

export function sanitizeTag(tag) {
  return String(tag || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 18);
}
