import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Layers, Shield, Sparkles, Target, Timer, Trophy, Zap } from 'lucide-react';
import { z } from 'zod';
import { PageHeader } from '../components/layout';
import { Badge, Button, Card, ErrorState, Field, LoadingBlock, Select } from '../components/ui';
import { useCurriculum, useMe } from '../lib/hooks';
import { post } from '../lib/api';
import type { Chapter, PublicQuestion, Session } from '../lib/types';

const DIFFICULTIES = ['adaptive', 'mixed', 'Easy', 'Medium', 'Hard', 'Expert'] as const;

const schema = z.object({
  chapterId: z.string().optional(),
  topicId: z.string().optional(),
  difficulty: z.enum(DIFFICULTIES),
  count: z.coerce.number().int().min(1).max(30),
});

export default function PracticePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data, isLoading, isError, error, refetch } = useCurriculum();
  const { data: me } = useMe();
  const [chapterId, setChapterId] = useState(params.get('chapterId') || '');
  const [topicId, setTopicId] = useState(params.get('topicId') || '');
  const [difficulty, setDifficulty] = useState<(typeof DIFFICULTIES)[number]>('adaptive');
  const [count, setCount] = useState(10);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const chapters = data?.chapters || [];
  const activeChapter = chapters.find((c) => String(c.id) === String(chapterId));
  const topics = activeChapter?.topics || [];

  const selectionLabel = useMemo(() => {
    if (topicId) {
      const t = topics.find((x) => String(x.id) === String(topicId));
      if (t) return t.title;
    }
    if (chapterId) return activeChapter?.title || 'Chapter';
    return 'All chapters';
  }, [topicId, chapterId, topics, activeChapter]);

  const start = async () => {
    setStartError(null);
    const parsed = schema.safeParse({ chapterId, topicId, difficulty, count });
    if (!parsed.success) {
      setStartError(parsed.error.issues[0]?.message || 'Check your settings.');
      return;
    }
    setStarting(true);
    try {
      const res = await post<{ session: Session; questions: PublicQuestion[]; empty?: boolean; message?: string }>(
        '/api/sessions',
        {
          mode: 'practice',
          chapterId: chapterId || null,
          topicId: topicId || null,
          difficulty,
          count,
        }
      );
      if (res.empty) {
        setStartError(res.message || 'No questions match those filters yet.');
        return;
      }
      navigate(`/play/practice/${res.session.id}`, { state: { payload: res } });
    } catch (e) {
      setStartError(e instanceof Error ? e.message : 'Could not start the session.');
    } finally {
      setStarting(false);
    }
  };

  if (isLoading) return <LoadingBlock label="Preparing practice" />;
  if (isError) return <ErrorState message={error?.message || 'Could not load the curriculum.'} onRetry={() => refetch()} />;

  const profile = me?.profile;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Practice"
        title="Build your session"
        description="Unlimited practice, filtered exactly how you want it. Every answer is graded on the server and feeds your mastery."
      />

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="p-6 sm:p-8">
          <div className="space-y-5">
            <Field label="Chapter" htmlFor="chapter">
              <Select
                id="chapter"
                value={chapterId}
                onChange={(e) => {
                  setChapterId(e.target.value);
                  setTopicId('');
                }}
              >
                <option value="">All chapters (mixed)</option>
                {chapters.map((c: Chapter) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.title}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Topic" htmlFor="topic" hint={topics.length ? undefined : 'Pick a chapter to narrow to a topic.'}>
              <Select
                id="topic"
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                disabled={!topics.length}
              >
                <option value="">Whole chapter</option>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Difficulty" htmlFor="difficulty">
                <Select id="difficulty" value={difficulty} onChange={(e) => setDifficulty(e.target.value as never)}>
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d === 'adaptive' ? 'Adaptive (recommended)' : d === 'mixed' ? 'Mixed difficulty' : d}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Questions" htmlFor="count">
                <Select id="count" value={count} onChange={(e) => setCount(Number(e.target.value))}>
                  {[5, 10, 15, 20, 25, 30].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <p className="-mt-2 text-xs leading-relaxed text-ink-500">Adaptive sets use your topic mastery to choose a starting mix: repeated trouble brings more foundational questions; strong mastery brings more advanced ones. You can change the difficulty any time.</p>

            {startError && (
              <p className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-400" role="alert">
                {startError}
              </p>
            )}

            <Button size="lg" className="w-full" loading={starting} onClick={start} icon={<PlayIcon />}>
              Start session
            </Button>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <Layers className="h-4 w-4 text-violet-300" />
              <h2 className="text-sm font-semibold text-white">Session summary</h2>
            </div>
            <dl className="space-y-2 text-sm">
              {[
                ['Scope', selectionLabel],
                ['Difficulty', difficulty === 'mixed' ? 'Mixed' : difficulty],
                ['Questions', String(count)],
                ['XP per correct', '8 – 40'],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <dt className="text-ink-400">{k}</dt>
                  <dd className="font-medium text-ink-100">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 rounded-xl border border-white/[0.06] bg-ink-900/50 p-3 text-xs leading-relaxed text-ink-400">
              Repeating a question you have already mastered three times earns no extra XP, so the
              fastest way to level up is new material.
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">Your stats</h2>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: 'Rating', value: profile?.rating ?? '—' },
                { label: 'Accuracy', value: profile ? `${profile.accuracy ?? 0}%` : '—' },
                { label: 'Level', value: profile?.level ?? '—' },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-white/[0.06] bg-ink-900/60 py-2.5">
                  <p className="font-display text-base font-bold text-white">{s.value}</p>
                  <p className="text-[10px] uppercase tracking-wider text-ink-500">{s.label}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="border-violet-400/20 bg-gradient-to-br from-violet-500/[0.08] to-transparent p-5">
            <div className="mb-2 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-gold-300" />
              <h2 className="text-sm font-semibold text-white">Or jump straight in</h2>
            </div>
            <div className="space-y-2">
              {[
                { to: '/ranked', icon: Trophy, label: 'Ranked Solo — 10 balanced questions', tone: 'text-gold-300' },
                { to: '/survival', icon: Shield, label: 'Survival — one strike and you are out', tone: 'text-rose-400' },
              ].map((m) => (
                <button
                  key={m.to}
                  onClick={() => navigate(m.to)}
                  className="flex w-full items-center gap-2.5 rounded-xl border border-white/[0.08] bg-ink-900/50 px-3 py-2.5 text-left text-sm text-ink-200 transition-colors hover:border-white/20 hover:text-white"
                >
                  <m.icon className={`h-4 w-4 ${m.tone}`} />
                  {m.label}
                  <ArrowRight className="ml-auto h-3.5 w-3.5 text-ink-500" />
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function PlayIcon() {
  return (
    <span className="grid h-5 w-5 place-items-center">
      <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M6.5 4.5v11l9-5.5-9-5.5z" />
      </svg>
    </span>
  );
}
