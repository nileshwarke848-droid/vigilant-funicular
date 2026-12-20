import { Link } from 'react-router-dom';
import { Archive, ArrowRight, BookOpenCheck, CircleCheck, RotateCcw } from 'lucide-react';
import { PageHeader } from '../components/layout';
import { MathText } from '../components/question';
import { Button, Card, EmptyState, ErrorState, LoadingBlock } from '../components/ui';
import { useMistakes } from '../lib/hooks';

export default function MistakesPage() {
  const { data, isLoading, isError, error, refetch } = useMistakes();
  if (isLoading) return <LoadingBlock label="Loading your error archive" />;
  if (isError) return <ErrorState message={error?.message || 'Could not load your error archive.'} onRetry={() => void refetch()} />;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Learn · Review"
        title="Error archive"
        description="Questions stay here until your latest attempt is correct. Review the reasoning, then practise the topic again."
      />
      {!data?.mistakes.length ? (
        <EmptyState
          icon={<CircleCheck className="h-7 w-7 text-mint-400" />}
          title="Nothing to revisit"
          body="Missed questions will appear here. Solve one correctly in a later session and it will leave your archive."
          action={<Link to="/practice"><Button>Start practice <ArrowRight className="ml-1 h-4 w-4" /></Button></Link>}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl border border-violet-400/15 bg-violet-400/[.05] px-4 py-3 text-xs text-ink-300">
            <Archive className="h-4 w-4 shrink-0 text-violet-300" />
            {data.mistakes.length} question{data.mistakes.length === 1 ? '' : 's'} to revisit · correctly answered questions are automatically cleared.
          </div>
          {data.mistakes.map((mistake) => (
            <Card key={mistake.questionId} className="overflow-hidden p-5 sm:p-6">
              <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="rounded-full border border-rose-400/25 bg-rose-400/10 px-2.5 py-1 font-semibold text-rose-300">Review needed</span>
                <span className="rounded-full border border-white/10 bg-ink-900/70 px-2.5 py-1 text-ink-300">{mistake.difficulty}</span>
                <span className="ml-auto text-ink-500">{mistake.chapterTitle} · {mistake.topicTitle}</span>
              </div>
              <h2 className="text-base font-semibold leading-relaxed text-white sm:text-lg"><MathText text={mistake.prompt} /></h2>
              {mistake.notation && <p className="mt-2 font-display text-lg text-electric-200"><MathText text={mistake.notation} /></p>}
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-rose-400/15 bg-rose-400/[.04] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-300">Your last answer</p>
                  <p className="mt-1 break-words text-sm text-ink-100"><MathText text={mistake.selected || 'No answer recorded'} /></p>
                </div>
                <div className="rounded-xl border border-mint-400/15 bg-mint-400/[.04] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-mint-400">Correct answer</p>
                  <p className="mt-1 break-words text-sm text-ink-100"><MathText text={mistake.answer} /></p>
                </div>
              </div>
              {mistake.mistakeTag && <p className="mt-3 text-xs font-medium text-gold-300">Common slip: {mistake.mistakeTag}</p>}
              {mistake.explanation && <p className="mt-3 text-sm leading-relaxed text-ink-200">{mistake.explanation}</p>}
              {mistake.steps?.length ? <ol className="mt-3 space-y-2 border-l-2 border-electric-400/30 pl-4">{mistake.steps.map((step, index) => <li key={`${mistake.questionId}-${index}`} className="text-sm leading-relaxed text-ink-300"><span className="mr-2 font-semibold text-electric-300">{index + 1}.</span><MathText text={step} /></li>)}</ol> : null}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[.06] pt-4">
                <span className="text-[11px] text-ink-500">Last tried {new Date(mistake.attemptedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                <Link to={`/practice?topicId=${mistake.topicId}`} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/10 px-4 text-xs font-bold text-violet-200 transition hover:bg-violet-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
                  <RotateCcw className="h-3.5 w-3.5" /> Practise this topic <BookOpenCheck className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
