import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, X } from 'lucide-react';
import type { PublicQuestion, QuestionOption } from '../lib/types';
import { DIFFICULTY_STYLE } from '../lib/rank';

/* Renders √(x), ^{2}, _{1} style micro-notation without a MathJax payload. */
export function MathText({ text, className = '' }: { text: string | null | undefined; className?: string }) {
  if (!text) return null;
  const parts = String(text).split(/(\^\{[^}]+\}|_\{[^}]+\}|\u221A\([^)]*\))/g);
  return (
    <span className={className}>
      {parts.map((part, i) => {
        if (part.startsWith('^{') && part.endsWith('}')) {
          return <sup key={i}>{part.slice(2, -1)}</sup>;
        }
        if (part.startsWith('_{') && part.endsWith('}')) {
          return <sub key={i}>{part.slice(2, -1)}</sub>;
        }
        if (part.startsWith('√(') && part.endsWith(')')) {
          return (
            <span key={i} className="whitespace-nowrap">
              √<span className="border-l border-current/40 pl-0.5">{part.slice(2, -1)}</span>
            </span>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}

export function DifficultyPill({ difficulty }: { difficulty: string }) {
  const s = DIFFICULTY_STYLE[difficulty] || DIFFICULTY_STYLE.Medium;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${s.cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {difficulty}
    </span>
  );
}

interface QuestionCardProps {
  question: PublicQuestion;
  index: number;
  total: number;
  value: string;
  onChange: (next: string) => void;
  submitted?: boolean;
  correct?: boolean;
  explanation?: string | null;
  steps?: string[] | null;
  mistakeTag?: string | null;
  correctAnswer?: string | null;
}

export function QuestionCard({
  question,
  index,
  total,
  value,
  onChange,
  submitted,
  correct,
  explanation,
  steps,
  mistakeTag,
  correctAnswer,
}: QuestionCardProps) {
  const [showSolution, setShowSolution] = useState(false);
  const isMulti = question.qtype === 'multi';

  const toggleMulti = (key: string) => {
    const current = value
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    const next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
    onChange(next.sort().join(','));
  };

  return (
    <article className="card relative overflow-hidden p-5 sm:p-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-ink-900/80 font-display text-sm font-bold text-violet-300">
            {index + 1}
          </span>
          <div className="text-xs text-ink-400">
            Question <span className="text-ink-200">{index + 1}</span> of {total}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <DifficultyPill difficulty={question.difficulty} />
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[11px] font-medium text-ink-400">
            {question.marks} marks
          </span>
        </div>
      </div>

      <h2 className="text-lg font-medium leading-relaxed text-white sm:text-xl">
        <MathText text={question.prompt} />
      </h2>
      {question.notation && (
        <div className="mt-3 inline-flex rounded-xl border border-electric-400/20 bg-electric-400/[0.07] px-4 py-2 font-display text-lg text-electric-200">
          <MathText text={question.notation} />
        </div>
      )}

      {question.qtype === 'numerical' && (
        <div className="mt-6">
          <label htmlFor={`q-${question.id}`} className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-ink-400">
            Your answer
          </label>
          <input
            id={`q-${question.id}`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            disabled={submitted}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="e.g. 42 or 12.5"
            className={`h-12 w-full max-w-xs rounded-xl border bg-ink-900/80 px-4 text-lg font-semibold text-white placeholder:text-ink-500 focus:outline-none focus:ring-2 focus:ring-violet-500/30 ${
              submitted ? 'border-white/10 opacity-70' : 'border-white/12'
            }`}
          />
          <p className="mt-2 text-xs text-ink-500">Numerical answers accept decimals and negative values.</p>
        </div>
      )}

      {question.qtype === 'boolean' && (
        <div className="mt-6 grid max-w-sm grid-cols-2 gap-3">
          {['True', 'False'].map((opt) => {
            const key = opt === 'True' ? 'A' : 'B';
            const active = value === key;
            return (
              <button
                key={opt}
                type="button"
                disabled={submitted}
                onClick={() => onChange(key)}
                className={`rounded-xl border px-4 py-3 text-sm font-semibold transition-all ${
                  active
                    ? 'border-violet-400 bg-violet-400/15 text-white'
                    : 'border-white/10 bg-ink-900/60 text-ink-300 hover:border-white/25'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      )}

      {(question.qtype === 'single' || question.qtype === 'multi') && (
        <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
          {(question.options || []).map((opt: QuestionOption) => {
            const active = isMulti
              ? value
                  .split(',')
                  .map((k) => k.trim())
                  .includes(opt.key)
              : value === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                disabled={submitted}
                onClick={() => (isMulti ? toggleMulti(opt.key) : onChange(opt.key))}
                aria-pressed={active}
                className={`group flex items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-sm transition-all duration-200 ${
                  active
                    ? 'border-violet-400/70 bg-violet-400/12 text-white shadow-[0_0_24px_-10px_rgba(139,92,246,0.9)]'
                    : 'border-white/[0.08] bg-ink-900/60 text-ink-200 hover:border-white/20 hover:bg-ink-800/80'
                }`}
              >
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border text-xs font-bold ${
                    active
                      ? 'border-violet-300/60 bg-violet-500/30 text-white'
                      : 'border-white/15 bg-white/[0.03] text-ink-400 group-hover:text-ink-200'
                  }`}
                >
                  {opt.key}
                </span>
                <span className="flex-1 leading-snug">
                  <MathText text={opt.text} />
                </span>
                {active && isMulti && <Check className="h-4 w-4 shrink-0 text-violet-300" />}
              </button>
            );
          })}
        </div>
      )}

      {isMulti && !submitted && (
        <p className="mt-3 text-xs text-ink-500">Multiple answers are correct — select all that apply.</p>
      )}

      {submitted && (
        <div
          className={`mt-6 rounded-xl border p-4 ${
            correct
              ? 'border-mint-400/25 bg-mint-400/[0.07]'
              : 'border-rose-400/25 bg-rose-400/[0.07]'
            } animate-fade-in`}
        >
          <div className="flex items-center gap-2">
            {correct ? (
              <Check className="h-5 w-5 text-mint-400" />
            ) : (
              <X className="h-5 w-5 text-rose-400" />
            )}
            <p className={`text-sm font-semibold ${correct ? 'text-mint-400' : 'text-rose-400'}`}>
              {correct ? 'Correct' : 'Not quite'}
            </p>
            {!correct && correctAnswer && (
              <span className="ml-auto text-xs text-ink-300">
                Answer: <span className="font-semibold text-ink-100">{correctAnswer}</span>
              </span>
            )}
          </div>
          {mistakeTag && !correct && (
            <p className="mt-2 text-xs font-medium text-gold-300">Common slip: {mistakeTag}</p>
          )}
          {explanation && <p className="mt-2 text-sm leading-relaxed text-ink-200">{explanation}</p>}
          {steps && steps.length > 0 && (
            <button
              type="button"
              onClick={() => setShowSolution((s) => !s)}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-electric-300 hover:text-electric-200"
            >
              {showSolution ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              {showSolution ? 'Hide solution' : 'Show step-by-step solution'}
            </button>
          )}
          {showSolution && steps && (
            <ol className="mt-3 space-y-2 border-l-2 border-electric-400/30 pl-4">
              {steps.map((s, i) => (
                <li key={i} className="text-sm leading-relaxed text-ink-200">
                  <span className="mr-1.5 font-semibold text-electric-300">{i + 1}.</span>
                  <MathText text={s} />
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </article>
  );
}

export function ReviewList({
  results,
}: {
  results: Array<{
    questionId: number;
    correct: boolean;
    selected: string;
    answer: string;
    prompt: string;
    notation: string | null;
    options: QuestionOption[] | null;
    qtype: string;
    explanation: string | null;
    steps: string[] | null;
    mistakeTag: string | null;
    difficulty: string;
  }>;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  return (
    <div className="space-y-3">
      {results.map((r, i) => (
        <div key={r.questionId} className="card px-4 py-3.5 sm:px-5">
          <button
            onClick={() => setOpenIdx(openIdx === i ? null : i)}
            className="flex w-full items-start gap-3 text-left"
            aria-expanded={openIdx === i}
          >
            <span
              className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg border text-xs font-bold ${
                r.correct
                  ? 'border-mint-400/40 bg-mint-400/10 text-mint-400'
                  : 'border-rose-400/40 bg-rose-400/10 text-rose-400'
              }`}
            >
              {i + 1}
            </span>
            <span className="flex-1 text-sm leading-snug text-ink-100">
              <MathText text={r.prompt} />
            </span>
            {openIdx === i ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-ink-400" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-ink-400" />
            )}
          </button>
          {openIdx === i && (
            <div className="mt-3 border-t border-white/[0.06] pt-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <p className="text-xs text-ink-400">
                  Your answer:{' '}
                  <span className="font-semibold text-ink-100">
                    {r.selected || '—'}
                    {r.options && r.options.find((o) => o.key === r.selected)
                      ? ` (${r.options.find((o) => o.key === r.selected)?.text})`
                      : ''}
                  </span>
                </p>
                <p className="text-xs text-ink-400">
                  Correct answer:{' '}
                  <span className="font-semibold text-mint-400">
                    {r.answer}
                    {r.options && r.options.find((o) => o.key === r.answer)
                      ? ` (${r.options.find((o) => o.key === r.answer)?.text})`
                      : ''}
                  </span>
                </p>
              </div>
              {r.mistakeTag && (
                <p className="mt-2 text-xs font-medium text-gold-300">Common slip: {r.mistakeTag}</p>
              )}
              {r.explanation && (
                <p className="mt-2 text-sm leading-relaxed text-ink-200">{r.explanation}</p>
              )}
              {r.steps && r.steps.length > 0 && (
                <ol className="mt-2 space-y-1.5 border-l-2 border-electric-400/30 pl-3">
                  {r.steps.map((s, j) => (
                    <li key={j} className="text-xs leading-relaxed text-ink-300">
                      {j + 1}. <MathText text={s} />
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
