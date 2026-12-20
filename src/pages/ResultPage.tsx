import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Clock, RotateCcw, Target, Zap } from 'lucide-react';
import { Badge, Button, Card, ErrorState, LoadingBlock } from '../components/ui';
import { ReviewList } from '../components/question';
import { get } from '../lib/api';
import { formatDuration, num } from '../lib/rank';
import type { AnswerResult, Session } from '../lib/types';

export default function ResultPage() {
  const { kind, id } = useParams<{ kind: string; id: string }>();
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ['result', kind, id],
    queryFn: async () => {
      if (kind === 'ranked' || kind === 'duel' || kind === 'room') {
        const res = await get<{
          match: { id: string; status: string; question_ids: number[]; config: Record<string, unknown> };
          participants: Array<{
            user_id: string;
            correct: number;
            total: number;
            score: number;
            rating_before: number;
            rating_after: number | null;
            is_winner: boolean | null;
            profiles?: { gamer_tag: string; avatar: string } | null;
          }>;
          questions: Array<{ id: number; prompt: string; answer?: string }>;
        }>(`/api/matches?id=${id}`);
        return { kind, ...res };
      }
      const res = await get<{
        session: Session;
        questions: Array<{ id: number; prompt: string; options: { key: string; text: string }[] | null }>;
        review: Array<{
          question_id: number;
          selected: string;
          is_correct: boolean;
          question: {
            id: number;
            prompt: string;
            answer: string;
            explanation: string;
            steps: string[];
            options: { key: string; text: string }[];
            qtype: string;
            difficulty: string;
            mistake_tag: string;
            notation: string;
          } | null;
        }>;
      }>(`/api/sessions?id=${id}`);
      const results: AnswerResult[] = res.review
        .filter((r) => r.question)
        .map((r) => ({
          questionId: r.question!.id,
          correct: r.is_correct,
          xp: 0,
          selected: r.selected,
          answer: r.question!.answer,
          qtype: r.question!.qtype as AnswerResult['qtype'],
          prompt: r.question!.prompt,
          notation: r.question!.notation,
          options: r.question!.options,
          explanation: r.question!.explanation,
          steps: r.question!.steps,
          mistakeTag: r.question!.mistake_tag,
          difficulty: r.question!.difficulty,
          topicId: 0,
          chapterId: 0,
        }));
      return { kind, session: res.session, results };
    },
    retry: false,
  });

  if (query.isLoading) return <LoadingBlock label="Loading result" />;
  if (query.isError) return <ErrorState message={query.error?.message || 'Could not load this result.'} />;

  const data = query.data;
  if (!data) return null;

  if ('session' in data && data.session) {
    const s = data.session as Session;
    const results = (data as { results: AnswerResult[] }).results;
    return (
      <div className="animate-fade-up">
        <Link
          to="/dashboard"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-ink-400 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to dashboard
        </Link>
        <Card className="p-6 sm:p-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-400">{s.mode} session</p>
          <h1 className="mt-1 font-display text-3xl font-bold capitalize text-white">{s.mode} result</h1>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Correct', value: `${s.correct}/${s.total}`, icon: Target },
              { label: 'Accuracy', value: `${s.accuracy}%`, icon: Target },
              { label: 'XP earned', value: `+${num(s.xp_earned)}`, icon: Zap },
              { label: 'Time', value: formatDuration(s.time_ms), icon: Clock },
            ].map((x) => (
              <div key={x.label} className="rounded-xl border border-white/[0.06] bg-ink-900/60 p-3">
                <x.icon className="mb-1 h-4 w-4 text-violet-300" />
                <p className="font-display text-xl font-bold text-white">{x.value}</p>
                <p className="text-[10px] uppercase tracking-wider text-ink-500">{x.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button onClick={() => navigate(0)} icon={<RotateCcw className="h-4 w-4" />}>
              Review again
            </Button>
            <Link to="/practice">
              <Button variant="secondary">New session</Button>
            </Link>
          </div>
        </Card>
        <h2 className="mb-3 mt-6 font-display text-lg font-semibold text-white">Question review</h2>
        <ReviewList results={results} />
      </div>
    );
  }

  const match = (data as { match: { status: string; question_ids: number[] } }).match;
  const participants = (data as { participants: unknown }).participants as Array<{
    user_id: string;
    correct: number;
    total: number;
    score: number;
    rating_before: number;
    rating_after: number | null;
    is_winner: boolean | null;
    profiles?: { gamer_tag: string; avatar: string } | null;
  }>;

  return (
    <div className="animate-fade-up">
      <Link
        to="/dashboard"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-ink-400 hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to dashboard
      </Link>
      <Card className="p-6 sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-400">Match</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-white">Head to head</h1>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {participants.map((p) => (
            <div key={p.user_id} className="rounded-xl border border-white/[0.08] bg-ink-900/60 p-4">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">{p.profiles?.avatar}</span>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-white">{p.profiles?.gamer_tag}</p>
                  <p className="text-xs text-ink-400">
                    {p.correct}/{p.total} correct
                  </p>
                </div>
                {p.is_winner && <Badge tone="gold">Winner</Badge>}
              </div>
              {p.rating_after !== null && (
                <p className="mt-2 text-xs text-ink-400">
                  Rating {p.rating_before} → <span className="font-semibold text-ink-100">{p.rating_after}</span>
                </p>
              )}
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-ink-500">
          Status: {match.status} · {match.question_ids.length} questions
        </p>
      </Card>
    </div>
  );
}
