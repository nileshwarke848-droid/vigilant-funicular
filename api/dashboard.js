import supabase from './db-client.js';
import { cors, requireUser, fail } from '../serverlib/http.js';
import {
  levelProgress,
  tierFor,
  istWeekKey,
  istDayKey,
  istDate,
  checkAchievements,
} from '../serverlib/game.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();
    if (!profile) return res.status(200).json({ onboarded: false });

    const since = (() => {
      const d = istDate();
      d.setUTCHours(0, 0, 0, 0);
      return d.toISOString();
    })();

    const [
      sessions,
      mastery,
      topics,
      chapters,
      friends,
      missions,
      achievements,
      weekly,
      xpToday,
    ] = await Promise.all([
      supabase
        .from('practice_sessions')
        .select('*')
        .eq('user_id', user.id)
        .order('started_at', { ascending: false })
        .limit(6),
      supabase.from('topic_mastery').select('*').eq('user_id', user.id),
      supabase.from('topics').select('id, title, chapter_id, sort_order'),
      supabase.from('chapters').select('id, title, icon').order('sort_order', { ascending: true }),
      supabase
        .from('friendships')
        .select('requester_id, addressee_id')
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
        .eq('status', 'accepted'),
      supabase
        .from('user_missions')
        .select('*, missions(*)')
        .eq('user_id', user.id)
        .limit(8),
      supabase
        .from('user_achievements')
        .select('*, achievements(*)')
        .eq('user_id', user.id)
        .order('earned_at', { ascending: false })
        .limit(4),
      supabase
        .from('weekly_stats')
        .select('*')
        .eq('user_id', user.id)
        .eq('week_key', istWeekKey())
        .maybeSingle(),
      supabase
        .from('xp_transactions')
        .select('amount, reason')
        .eq('user_id', user.id)
        .gte('created_at', since),
    ]);

    const chapterById = new Map((chapters.data || []).map((c) => [c.id, c]));
    const masteryRows = mastery.data || [];
    const practisedTopicIds = new Set(masteryRows.map((m) => m.topic_id));

    const weakest = masteryRows
      .filter((m) => m.attempts >= 2)
      .sort((a, b) => Number(a.mastery) - Number(b.mastery))
      .slice(0, 3)
      .map((m) => ({
        topicId: m.topic_id,
        title: (topics.data || []).find((t) => t.id === m.topic_id)?.title || 'Topic',
        chapterId: m.chapter_id,
        chapterTitle: chapterById.get(m.chapter_id)?.title || 'Chapter',
        mastery: Number(m.mastery),
        attempts: m.attempts,
        correct: m.correct,
      }));

    const recommended = (topics.data || [])
      .filter((t) => !practisedTopicIds.has(t.id) || (masteryRows.find((m) => m.topic_id === t.id)?.mastery ?? 0) < 50)
      .slice(0, 3)
      .map((t) => ({
        topicId: t.id,
        title: t.title,
        chapterId: t.chapter_id,
        chapterTitle: chapterById.get(t.chapter_id)?.title || 'Chapter',
        icon: chapterById.get(t.chapter_id)?.icon || '📐',
      }));

    const friendIds = (friends.data || []).map((f) =>
      f.requester_id === user.id ? f.addressee_id : f.requester_id
    );
    let friendsPreview = [];
    if (friendIds.length) {
      const { data: fp } = await supabase
        .from('profiles')
        .select('id, gamer_tag, avatar, rating, level, xp')
        .in('id', [user.id, ...friendIds])
        .order('rating', { ascending: false })
        .limit(6);
      friendsPreview = (fp || []).map((p) => ({
          ...p,
          tier: tierFor(p.rating),
          isMe: p.id === user.id,
        }));
    }

    const xpRows = xpToday.data || [];
    const totalXpToday = xpRows.reduce((s, r) => s + (r.amount || 0), 0);

    return res.status(200).json({
      onboarded: true,
      dayKey: istDayKey(),
      profile: {
        ...profile,
        accuracy: profile.attempts ? Math.round((profile.correct_answers / profile.attempts) * 1000) / 10 : 0,
        levelProgress: levelProgress(profile.xp),
        tier: tierFor(profile.rating),
      },
      sessions: sessions.data || [],
      weakest,
      recommended,
      friendsPreview,
      missions: (missions.data || []).map((m) => ({
        id: m.id,
        title: m.missions?.title,
        icon: m.missions?.icon,
        xpReward: m.missions?.xp_reward,
        progress: m.progress,
        target: m.missions?.target,
        claimed: m.claimed,
        dateKey: m.date_key,
      })),
      recentAchievements: (achievements.data || []).map((a) => ({
        id: a.id,
        name: a.achievements?.name,
        icon: a.achievements?.icon,
        description: a.achievements?.description,
        earnedAt: a.earned_at,
      })),
      weekly: weekly.data || { xp: 0, questions: 0, correct: 0 },
      today: { xp: totalXpToday },
      chapters: (chapters.data || []).map((c) => ({
        ...c,
        mastery:
          masteryRows.filter((m) => m.chapter_id === c.id).length > 0
            ? Math.round(
                masteryRows
                  .filter((m) => m.chapter_id === c.id)
                  .reduce((s, m) => s + Number(m.mastery), 0) /
                  masteryRows.filter((m) => m.chapter_id === c.id).length
              )
            : 0,
      })),
    });
  } catch (err) {
    return fail(res, err);
  }
}
