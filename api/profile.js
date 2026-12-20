import supabase from './db-client.js';
import { cors, fail } from '../serverlib/http.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const tag = String(req.query?.tag || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!tag) return res.status(400).json({ error: 'tag is required' });

    const { data: p, error } = await supabase
      .from('profiles')
      .select('id, gamer_tag, avatar, bio, rating, xp, level, attempts, correct_answers, created_at, school_class')
      .eq('gamer_tag', tag)
      .maybeSingle();
    if (error) throw error;
    if (!p) return res.status(404).json({ error: 'Player not found.' });

    const [achResult, masteryResult, topicsResult, chaptersResult, recentResult] = await Promise.all([
      supabase.from('user_achievements').select('earned_at, achievements(name, icon, description)').eq('user_id', p.id).order('earned_at', { ascending: false }).limit(12),
      supabase.from('topic_mastery').select('topic_id, chapter_id, attempts, correct, mastery').eq('user_id', p.id).order('mastery', { ascending: false }).limit(500),
      supabase.from('topics').select('id, title, chapter_id'),
      supabase.from('chapters').select('id, title, icon').order('sort_order', { ascending: true }),
      supabase.from('attempts').select('is_correct').eq('user_id', p.id).order('created_at', { ascending: false }).limit(20),
    ]);
    for (const result of [achResult, masteryResult, topicsResult, chaptersResult, recentResult]) {
      if (result.error) throw result.error;
    }

    const achievementRows = achResult.data || [];
    const mastery = masteryResult.data || [];
    const topics = topicsResult.data || [];
    const chapters = chaptersResult.data || [];
    const topicById = new Map(topics.map((topic) => [topic.id, topic]));
    const chapterById = new Map(chapters.map((chapter) => [chapter.id, chapter]));
    const recentAttempts = recentResult.data || [];

    const byChapter = new Map();
    for (const row of mastery) {
      const bucket = byChapter.get(row.chapter_id) || { weighted: 0, weight: 0, attempts: 0, topics: 0 };
      const weight = Math.max(1, row.attempts || 0);
      bucket.weighted += Number(row.mastery || 0) * weight;
      bucket.weight += weight;
      bucket.attempts += row.attempts || 0;
      bucket.topics += 1;
      byChapter.set(row.chapter_id, bucket);
    }
    const chapterMastery = [...byChapter.entries()].map(([chapterId, item]) => ({
      chapterId,
      title: chapterById.get(chapterId)?.title || 'Chapter',
      icon: chapterById.get(chapterId)?.icon || '',
      mastery: item.weight ? Math.round((item.weighted / item.weight) * 10) / 10 : 0,
      attempts: item.attempts,
      topics: item.topics,
    })).sort((a, b) => b.mastery - a.mastery);

    return res.status(200).json({
      profile: {
        ...p,
        accuracy: p.attempts ? Math.round((p.correct_answers / p.attempts) * 1000) / 10 : 0,
      },
      recentAccuracy: recentAttempts.length ? Math.round((recentAttempts.filter((attempt) => attempt.is_correct).length / recentAttempts.length) * 1000) / 10 : null,
      recentSampleSize: recentAttempts.length,
      achievements: achievementRows.map((a) => ({
        name: a.achievements?.name,
        icon: a.achievements?.icon,
        description: a.achievements?.description,
        earnedAt: a.earned_at,
      })),
      topTopics: mastery.slice(0, 6).map((row) => ({
        title: topicById.get(row.topic_id)?.title || 'Topic',
        mastery: Number(row.mastery),
        attempts: row.attempts,
      })),
      weakestTopics: [...mastery].sort((a, b) => Number(a.mastery) - Number(b.mastery)).slice(0, 6).map((row) => ({
        title: topicById.get(row.topic_id)?.title || 'Topic',
        mastery: Number(row.mastery),
        attempts: row.attempts,
      })),
      chapterMastery,
    });
  } catch (err) {
    return fail(res, err);
  }
}
