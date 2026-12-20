import supabase from './db-client.js';
import { cors, fail } from '../serverlib/http.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

    const [{ data: chapters, error: e1 }, { data: topics, error: e2 }] = await Promise.all([
      supabase.from('chapters').select('*').order('sort_order', { ascending: true }),
      supabase.from('topics').select('*').order('sort_order', { ascending: true }),
    ]);
    if (e1) throw e1;
    if (e2) throw e2;

    const byChapter = new Map();
    for (const t of topics || []) {
      const list = byChapter.get(t.chapter_id) || [];
      list.push(t);
      byChapter.set(t.chapter_id, list);
    }

    return res.status(200).json({
      chapters: (chapters || []).map((c) => ({
        ...c,
        topics: byChapter.get(c.id) || [],
      })),
    });
  } catch (err) {
    return fail(res, err);
  }
}
