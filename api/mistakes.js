import supabase from './db-client.js';
import { cors, requireUser, fail } from '../serverlib/http.js';

// A question remains in the archive until the student's latest recorded attempt is correct.
export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

    const { data: attempts, error } = await supabase
      .from('attempts')
      .select('question_id, selected, is_correct, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1000);
    if (error) throw error;

    const latest = new Map();
    for (const attempt of attempts || []) {
      if (!latest.has(attempt.question_id)) latest.set(attempt.question_id, attempt);
    }
    const open = [...latest.values()].filter((attempt) => !attempt.is_correct).slice(0, 100);
    if (!open.length) return res.status(200).json({ mistakes: [] });

    const questionIds = open.map((attempt) => attempt.question_id);
    const { data: questions, error: questionError } = await supabase
      .from('questions')
      .select('id, prompt, notation, answer, explanation, steps, mistake_tag, difficulty, topic_id, chapter_id')
      .in('id', questionIds);
    if (questionError) throw questionError;

    const topicIds = [...new Set((questions || []).map((question) => question.topic_id))];
    const chapterIds = [...new Set((questions || []).map((question) => question.chapter_id))];
    const [{ data: topics, error: topicError }, { data: chapters, error: chapterError }] = await Promise.all([
      supabase.from('topics').select('id, title').in('id', topicIds),
      supabase.from('chapters').select('id, title').in('id', chapterIds),
    ]);
    if (topicError) throw topicError;
    if (chapterError) throw chapterError;

    const byQuestion = new Map((questions || []).map((question) => [question.id, question]));
    const topicNames = new Map((topics || []).map((topic) => [topic.id, topic.title]));
    const chapterNames = new Map((chapters || []).map((chapter) => [chapter.id, chapter.title]));
    return res.status(200).json({
      mistakes: open.flatMap((attempt) => {
        const question = byQuestion.get(attempt.question_id);
        if (!question) return [];
        return [{
          questionId: question.id,
          prompt: question.prompt,
          notation: question.notation,
          answer: question.answer,
          explanation: question.explanation,
          steps: question.steps,
          mistakeTag: question.mistake_tag,
          difficulty: question.difficulty,
          selected: attempt.selected,
          attemptedAt: attempt.created_at,
          topicId: question.topic_id,
          topicTitle: topicNames.get(question.topic_id) || 'Topic',
          chapterTitle: chapterNames.get(question.chapter_id) || 'Chapter',
        }];
      }),
    });
  } catch (err) {
    return fail(res, err);
  }
}
