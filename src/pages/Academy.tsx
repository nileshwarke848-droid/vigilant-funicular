import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Circle, Target } from 'lucide-react';
import { PageHeader } from '../components/layout';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingBlock, ProgressBar, SectionTitle } from '../components/ui';
import { useCurriculum, useLesson } from '../lib/hooks';

export function Academy() {
  const { data, isLoading, isError, error, refetch } = useCurriculum();

  if (isLoading) return <LoadingBlock label="Opening the Academy" />;
  if (isError) return <ErrorState message={error?.message || 'Could not load the curriculum.'} onRetry={() => refetch()} />;

  const chapters = data?.chapters || [];

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Mathematics Academy"
        title="Class 9 · CBSE"
        description="Twelve chapters, each broken into topics with explanations, worked examples, guided practice and a mastery assessment."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {chapters.map((c, i) => (
          <motion.div
            key={c.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03 }}
          >
            <Link to={`/chapter/${c.id}`} className="block h-full">
              <Card hover className="flex h-full flex-col p-5">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-ink-900/80 text-2xl">
                    {c.icon}
                  </span>
                  <span className="font-display text-3xl font-bold text-white/[0.07]">
                    {String(c.sort_order).padStart(2, '0')}
                  </span>
                </div>
                <h2 className="text-base font-semibold text-white">{c.title}</h2>
                <p className="mt-1.5 line-clamp-2 flex-1 text-sm leading-relaxed text-ink-400">
                  {c.description}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                  <span className="text-xs text-ink-400">
                    {c.topics?.length ?? 0} topics
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300">
                    Study <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Card>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export function ChapterPage() {
  const { id } = useParams<{ id: string }>();
  const chapterId = Number(id);
  const { data, isLoading, isError, error, refetch } = useCurriculum();

  if (isLoading) return <LoadingBlock label="Loading chapter" />;
  if (isError) return <ErrorState message={error?.message || 'Could not load this chapter.'} onRetry={() => refetch()} />;

  const chapter = data?.chapters.find((c) => c.id === chapterId);
  if (!chapter) {
    return (
      <EmptyState
        icon="📚"
        title="Chapter not found"
        body="That chapter is not part of the Class 9 syllabus."
        action={<Link to="/academy"><Button>Back to Academy</Button></Link>}
      />
    );
  }

  return (
    <div className="animate-fade-up">\n      <Link
        to="/academy"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-ink-400 transition-colors hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All chapters
      </Link>

      <div className="card relative mb-8 overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-violet-500/15 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <span className="grid h-16 w-16 place-items-center rounded-3xl border border-white/10 bg-ink-900/80 text-4xl">
            {chapter.icon}
          </span>
          <div className="flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-violet-300/80">
              Chapter {chapter.sort_order}
            </p>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">{chapter.title}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-400">{chapter.description}</p>
          </div>
          <Link to={`/practice?chapterId=${chapter.id}`}>
            <Button icon={<Target className="h-4 w-4" />}>Practise chapter</Button>
          </Link>
        </div>
      </div>

      <SectionTitle eyebrow="Topics" title="Work through in order" />
      <div className="space-y-3">
        {(chapter.topics || []).map((t, i) => (
          <Card key={t.id} hover className="p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-ink-900/80 font-display text-sm font-bold text-violet-300">
                  {i + 1}
                </span>
                <div>
                  <h2 className="text-base font-semibold text-white">{t.title}</h2>
                  <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-400">{t.summary}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Link to={`/lesson/${t.id}`}>
                      <Button size="sm" variant="secondary" icon={<BookOpen className="h-3.5 w-3.5" />}>
                        Read lesson
                      </Button>
                    </Link>
                    <Link to={`/practice?topicId=${t.id}`}>
                      <Button size="sm" icon={<Target className="h-3.5 w-3.5" />}>
                        Practise topic
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function LessonPage() {
  const { topicId } = useParams<{ topicId: string }>();
  const { data, isLoading, isError, error, refetch } = useLesson(Number(topicId));
  const curriculum = useCurriculum();
  const read = useStateSafe();

  const lesson = data?.lessons?.[0];
  const chapter = curriculum.data?.chapters.find((c) => c.id === lesson?.chapter_id);

  if (isLoading) return <LoadingBlock label="Opening lesson" />;
  if (isError) return <ErrorState message={error?.message || 'Could not load this lesson.'} onRetry={() => refetch()} />;
  if (!lesson) {
    return (
      <EmptyState
        icon="📖"
        title="Lesson not found"
        body="This topic does not have a lesson yet."
        action={<Link to="/academy"><Button>Back to Academy</Button></Link>}
      />
    );
  }

  const body = lesson.body || {};

  return (
    <div className="animate-fade-up">\n      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to={`/chapter/${lesson.chapter_id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {chapter?.title || 'Chapter'}
          </Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">{lesson.title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge>{lesson.read_minutes} min read</Badge>
          <Button
            variant={read.done ? 'secondary' : 'gold'}
            size="sm"
            icon={<CheckCircle2 className="h-4 w-4" />}
            loading={read.busy}
            disabled={read.done}
            onClick={() => read.mark(lesson.id)}
          >
            {read.done ? 'Lesson completed' : 'Mark as read (+25 XP)'}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card className="p-6 sm:p-8">
            <p className="text-[15px] leading-7 text-ink-200">{body.intro}</p>
          </Card>

          {body.keyPoints && body.keyPoints.length > 0 && (
            <Card className="p-6">
              <h2 className="mb-3 text-base font-semibold text-white">Key ideas</h2>
              <ul className="space-y-2.5">
                {body.keyPoints.map((k, i) => (
                  <li key={i} className="flex gap-3 text-sm leading-relaxed text-ink-200">
                    <Circle className="mt-1.5 h-2.5 w-2.5 shrink-0 fill-violet-400 text-violet-400" />
                    {k}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {body.formulas && body.formulas.length > 0 && (
            <Card className="border-electric-400/20 bg-electric-400/[0.05] p-6">
              <h2 className="mb-3 text-base font-semibold text-electric-200">Formulas to remember</h2>
              <div className="flex flex-wrap gap-2">
                {body.formulas.map((f, i) => (
                  <span
                    key={i}
                    className="rounded-xl border border-electric-400/20 bg-ink-900/60 px-4 py-2 font-display text-sm text-electric-100"
                  >
                    {f}
                  </span>
                ))}
              </div>
            </Card>
          )}

          {body.examples && body.examples.length > 0 && (
            <Card className="p-6">
              <h2 className="mb-4 text-base font-semibold text-white">Worked examples</h2>
              <div className="space-y-5">
                {body.examples.map((ex, i) => (
                  <div key={i} className="rounded-xl border border-white/[0.06] bg-ink-900/50 p-4">
                    <p className="text-sm font-medium text-white">
                      <span className="mr-2 text-violet-300">Example {i + 1}.</span>
                      {ex.question}
                    </p>
                    <ol className="mt-3 space-y-1.5 border-l-2 border-violet-400/30 pl-4">
                      {ex.steps.map((s, j) => (
                        <li key={j} className="text-sm leading-relaxed text-ink-200">
                          <span className="mr-1.5 font-semibold text-violet-300">{j + 1}.</span>
                          {s}
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {body.mistakes && body.mistakes.length > 0 && (
            <Card className="border-rose-400/20 bg-rose-400/[0.04] p-6">
              <h2 className="mb-3 text-base font-semibold text-rose-300">Common mistakes</h2>
              <ul className="space-y-2">
                {body.mistakes.map((m, i) => (
                  <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-ink-200">
                    <span className="mt-1 text-rose-400">×</span>
                    {m}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {body.summary && (
            <Card className="p-6">
              <h2 className="mb-2 text-base font-semibold text-white">One-line summary</h2>
              <p className="text-sm leading-relaxed text-gold-200">{body.summary}</p>
            </Card>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-5">
            <h2 className="mb-2 text-sm font-semibold text-white">Test yourself</h2>
            <p className="mb-4 text-xs leading-relaxed text-ink-400">
              Ten questions on this topic, graded on the server, with step-by-step solutions for every
              mistake.
            </p>
            <Link to={`/practice?topicId=${lesson.topic_id}`}>
              <Button className="w-full" icon={<Target className="h-4 w-4" />}>
                Start topic practice
              </Button>
            </Link>
            <Link to={`/practice?chapterId=${lesson.chapter_id}`}>
              <Button variant="secondary" className="mt-2 w-full">
                Whole chapter
              </Button>
            </Link>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">Chapter progress</h2>
            <p className="mb-2 text-xs text-ink-400">{chapter?.title}</p>
            <ProgressBar value={0} tone="gold" />
            <p className="mt-2 text-[11px] leading-relaxed text-ink-500">
              Progress fills in as your topic mastery grows.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}

/* Small helper so the "mark as read" button keeps its own state. */
function useStateSafe() {
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const mark = async (id: number) => {
    setBusy(true);
    try {
      const { post } = await import('../lib/api');
      const res = await post<{ xp: number }>('/api/lessons', { lessonId: id });
      setDone(true);
      const { toast } = await import('../components/ui');
      toast(res.xp ? `Lesson complete — +${res.xp} XP` : 'Lesson already completed', 'success');
    } catch (e) {
      const { toast } = await import('../components/ui');
      toast(e instanceof Error ? e.message : 'Could not mark the lesson', 'error');
    } finally {
      setBusy(false);
    }
  };
  return { done, busy, mark };
}
