import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Target,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import { PageHeader } from '../components/layout';
import { useAuth } from '../contexts/AuthContext';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  LoadingBlock,
  ProgressBar,
  RankBadge,
} from '../components/ui';
import { DifficultyPill, QuestionCard, ReviewList } from '../components/question';
import { get, post } from '../lib/api';
import { formatClock, formatDuration, num, tierFor } from '../lib/rank';
import type { AnswerResult, MatchSubmitResponse, PublicQuestion, Session, SubmitResponse } from '../lib/types';

type Kind = 'practice' | 'daily' | 'survival' | 'ranked' | 'duel' | 'room' | 'tournament';

interface Loaded {
  questions: PublicQuestion[];
  durationSec: number;
  label: string;
  difficulty?: string;
  matchId?: string;
  sessionId?: string;
  roomCode?: string | null;
}

const KIND_LABEL: Record<Kind, string> = {
  practice: 'Practice',
  daily: 'Daily Challenge',
  survival: 'Survival',
  ranked: 'Ranked Solo',
  duel: 'Friend Duel',
  room: 'Private Room',
  tournament: 'Tournament Match',
};

export default function PlayPage() {
  const { kind, id } = useParams<{ kind: string; id: string }>();
  const navigate = useNavigate();
  const mode = (kind || 'practice') as Kind;

  const query = useQuery({
    queryKey: ['play', mode, id],
    queryFn: async (): Promise<Loaded> => {
      if (mode === 'ranked' || mode === 'duel' || mode === 'room' || mode === 'tournament') {
        const res = mode === 'tournament'
          ? await post<{ match: { id: string; config: Record<string, unknown>; room_code: string | null }; questions: PublicQuestion[] }>('/api/matches', { action: 'startTournamentMatch', matchId: id })
          : await get<{ match: { id: string; config: Record<string, unknown>; room_code: string | null }; questions: PublicQuestion[] }>(`/api/matches?id=${id}`);
        return {
          questions: res.questions,
          durationSec: Number(res.match.config?.durationSec) || 420,
          label: KIND_LABEL[mode],
          matchId: res.match.id,
          roomCode: res.match.room_code,
        };
      }
      const res = await get<{ session: Session; questions: PublicQuestion[] }>(`/api/sessions?id=${id}`);
      return {
        questions: res.questions,
        durationSec: res.session.duration_sec || 900,
        label: KIND_LABEL[mode],
        difficulty: res.session.difficulty,
        sessionId: res.session.id,
      };
    },
    retry: false,
  });

  return <Runner mode={mode} id={id || ''} loaded={query.data} loading={query.isLoading} error={query.error} />;
}

function Runner({
  mode,
  id,
  loaded,
  loading,
  error,
}: {
  mode: Kind;
  id: string;
  loaded?: Loaded;
  loading: boolean;
  error: unknown;
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const questions = loaded?.questions || [];
  const [answers, setAnswers] = useState<Record<number, { answer: string; startedAt: number }>>({});
  const [index, setIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResponse | MatchSubmitResponse | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(loaded?.durationSec ?? 900);
  const [survivalFeedback, setSurvivalFeedback] = useState<{
    correct: boolean;
    stage: number;
  } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const startedAt = useRef(Date.now());
  const submittedRef = useRef(false);

  useEffect(() => {
    if (loaded) setSecondsLeft(loaded.durationSec);
  }, [loaded]);

  useEffect(() => {
    if (!loaded || result) return;
    const t = window.setInterval(() => setSecondsLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => window.clearInterval(t);
  }, [loaded, result]);

  const current = questions[index];
  const selected = answers[current?.id]?.answer ?? '';

  const record = useCallback((questionId: number, answer: string) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { answer, startedAt: prev[questionId]?.startedAt ?? Date.now() },
    }));
  }, []);

  const payload = useCallback(
    () =>
      questions.map((q) => ({
        questionId: q.id,
        answer: answers[q.id]?.answer ?? '',
        timeMs: answers[q.id] ? Math.max(0, Date.now() - (answers[q.id]?.startedAt ?? Date.now())) : 0,
      })),
    [questions, answers]
  );

  const submitAll = useCallback(async () => {
    if (!loaded || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      if (loaded.matchId) {
        const res = await post<MatchSubmitResponse>('/api/match-submit', {
          matchId: loaded.matchId,
          answers: payload(),
        });
        setResult(res);
      } else if (loaded.sessionId) {
        const res = await post<SubmitResponse>('/api/session-submit', {
          sessionId: loaded.sessionId,
          answers: payload(),
        });
        setResult(res);
      }
    } catch (e) {
      submittedRef.current = false;
      setSubmitError(e instanceof Error ? e.message : 'Could not submit your answers.');
    } finally {
      setSubmitting(false);
    }
  }, [loaded, payload]);

  useEffect(() => {
    if (!loaded?.matchId || !result || !('waiting' in result) || !result.waiting || !user?.id) return;
    let cancelled = false;
    let timer = 0;
    const checkMatch = async () => {
      try {
        const data = await get<{
          match: { status: string };
          participants: Array<{ user_id: string; score: number; rating_before: number; rating_after: number | null; is_winner: boolean | null }>;
        }>(`/api/matches?id=${loaded.matchId}`);
        if (cancelled) return;
        if (data.match.status === 'completed') {
          const mine = data.participants.find((participant) => participant.user_id === user.id);
          const rival = data.participants.find((participant) => participant.user_id !== user.id);
          if (mine) {
            const newRating = mine.rating_after ?? mine.rating_before;
            const won = Boolean(rival) && mine.score > (rival?.score ?? 0);
            const draw = Boolean(rival) && mine.score === rival?.score;
            setResult((previous) => previous && 'waiting' in previous ? {
              ...previous,
              waiting: false,
              rating: newRating,
              ratingDelta: newRating - mine.rating_before,
              outcome: { type: 'duel', delta: newRating - mine.rating_before, rating: newRating, won, draw },
            } : previous);
            return;
          }
        }
      } catch {
        // Temporary network errors are retried while the opponent's result is pending.
      }
      if (!cancelled) timer = window.setTimeout(checkMatch, 2500);
    };
    timer = window.setTimeout(checkMatch, 1500);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [loaded?.matchId, result, user?.id]);

  const submitSurvivalAnswer = useCallback(async () => {
    if (!loaded?.sessionId || !current || submitting) return;
    if (!selected.trim()) {
      setSubmitError('Pick an answer before continuing.');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await post<{ correct: boolean; result: AnswerResult; stage: number; finished: boolean; xp: number }>(
        '/api/session-answer',
        {
          sessionId: loaded.sessionId,
          questionId: current.id,
          answer: selected,
          timeMs: Math.max(0, Date.now() - (answers[current.id]?.startedAt ?? Date.now())),
        }
      );
      setSurvivalFeedback({ correct: res.correct, stage: res.stage });
      if (!res.correct) {
        window.setTimeout(() => void finalizeSurvival(), 1200);
      }
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not check that answer.');
    } finally {
      setSubmitting(false);
    }
  }, [loaded, current, selected, submitting, answers]);

  const finalizeSurvival = useCallback(async () => {
    if (!loaded?.sessionId) return;
    setSubmitting(true);
    try {
      const res = await get<{ session: Session; review: Array<{ is_correct: boolean; question: { id: number; prompt: string; answer: string; explanation: string; steps: string[]; options: { key: string; text: string }[]; qtype: string; difficulty: string; mistake_tag: string; notation: string } | null; selected: string }> }>(
        `/api/sessions?id=${loaded.sessionId}`
      );
      setResult({
        results: res.review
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
          })),
        correct: res.session.correct,
        total: res.session.total,
        accuracy: res.session.accuracy,
        timeMs: res.session.time_ms,
        xp: res.session.xp_earned,
        finished: true,
        session: res.session,
        achievements: [],
      });
    } catch {
      setSubmitError('Could not load your run summary.');
    } finally {
      setSubmitting(false);
    }
  }, [loaded]);

  if (loading) return <LoadingBlock label="Loading your questions" />;
  if (error) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Could not load this session.'}
        onRetry={() => navigate('/practice')}
      />
    );
  }
  if (!loaded || questions.length === 0) {
    return (
      <Card className="mx-auto max-w-md p-8 text-center">
        <p className="text-sm text-ink-300">This session has no questions.</p>
        <Link to="/practice" className="mt-4 inline-block">
          <Button>Back to practice</Button>
        </Link>
      </Card>
    );
  }

  /* ---------------------------- Result screen ---------------------------- */

  if (result) {
    const isMatch = 'ratingDelta' in result;
    const accuracy = result.accuracy;
    const headline =
      accuracy === 100
        ? 'Flawless'
        : accuracy >= 80
          ? 'Dominant'
          : accuracy >= 60
            ? 'Solid win'
            : accuracy >= 40
              ? 'Contested'
              : 'Rough round';
    return (
      <div className="animate-fade-up">
        <Card className="relative overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-violet-500/20 blur-3xl" aria-hidden="true" />
          <div className="relative">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-400">
              {isMatch ? 'Match complete' : 'Session complete'}
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">{headline}</h1>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Correct', value: `${result.correct}/${result.total}`, icon: CheckCircle2, tone: 'text-mint-400' },
                { label: 'Accuracy', value: `${accuracy}%`, icon: Target, tone: 'text-electric-300' },
                { label: 'XP earned', value: `+${num(result.xp)}`, icon: Zap, tone: 'text-gold-300' },
                {
                  label: 'Time',
                  value: formatDuration('timeMs' in result ? result.timeMs : 0),
                  icon: Clock,
                  tone: 'text-ink-200',
                },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-white/[0.06] bg-ink-900/60 p-3">
                  <s.icon className={`mb-1 h-4 w-4 ${s.tone}`} />
                  <p className="font-display text-xl font-bold text-white">{s.value}</p>
                  <p className="text-[10px] uppercase tracking-wider text-ink-500">{s.label}</p>
                </div>
              ))}
            </div>

            {isMatch && result.waiting ? (
              <div role="status" className="mt-4 flex items-center gap-3 rounded-xl border border-electric-400/20 bg-electric-400/[.05] p-4">
                <Clock className="h-5 w-5 text-electric-300" />
                <div><p className="text-sm font-semibold text-white">Your score is locked in</p><p className="text-xs text-ink-400">Waiting for your rival to finish. This result updates automatically.</p></div>
              </div>
            ) : isMatch && (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.06] bg-ink-900/50 p-4">
                <Trophy className="h-5 w-5 text-gold-300" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-white">
                    Rating {result.ratingDelta >= 0 ? 'up' : 'down'}{' '}
                    <span className={result.ratingDelta >= 0 ? 'text-mint-400' : 'text-rose-400'}>
                      {result.ratingDelta >= 0 ? '+' : ''}
                      {result.ratingDelta}
                    </span>
                  </p>
                  <p className="text-xs text-ink-400">
                    New rating {num(result.rating)} · {tierFor(result.rating).label}
                  </p>
                </div>
                <RankBadge rating={result.rating} />
              </div>
            )}

            {result.achievements.length > 0 && (
              <div className="mt-4 rounded-xl border border-gold-400/25 bg-gold-400/[0.07] p-4">
                <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-gold-200">
                  <Award className="h-4 w-4" /> Achievement unlocked
                </p>
                <ul className="space-y-1">
                  {result.achievements.map((a) => (
                    <li key={a.code} className="text-sm text-ink-200">
                      {a.icon} {a.name} <span className="text-ink-500">— {a.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-2">
              <Button
                onClick={() => navigate(0)}
                icon={<RotateCcw className="h-4 w-4" />}
              >
                Play again
              </Button>
              <Link to="/dashboard">
                <Button variant="secondary">Back to dashboard</Button>
              </Link>
              <Link to="/leaderboard">
                <Button variant="ghost" icon={<Trophy className="h-4 w-4" />}>
                  Leaderboards
                </Button>
              </Link>
            </div>
          </div>
        </Card>

        <div className="mt-6">
          <h2 className="mb-3 font-display text-lg font-semibold text-white">Review every question</h2>
          <ReviewList results={result.results as AnswerResult[]} />
        </div>
      </div>
    );
  }

  /* ---------------------------- Runner screen ---------------------------- */

  const answered = Object.keys(answers).filter((k) => (answers[Number(k)]?.answer ?? '').trim() !== '').length;
  const allAnswered = answered >= questions.length;
  const isSurvival = mode === 'survival';

  return (
    <div className="animate-fade-up">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to={mode === 'daily' ? '/daily-challenge' : '/practice'}
            className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-ink-800/60 text-ink-300 transition-colors hover:text-white"
            aria-label="Leave session"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-300/80">
              {loaded.label}
            </p>
            <p className="text-xs text-ink-400">
              {isSurvival ? `Stage ${index + 1}` : `${answered}/${questions.length} answered`}
              {loaded.difficulty === 'adaptive' && <span className="ml-2 rounded-full border border-violet-400/25 bg-violet-400/10 px-2 py-0.5 text-[10px] font-semibold text-violet-200">Adaptive set</span>}
              {loaded.roomCode && <span className="ml-2 text-electric-300">Room {loaded.roomCode}</span>}
            </p>
          </div>
        </div>
        <div
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 font-display text-sm font-semibold tabular-nums ${
            secondsLeft < 60
              ? 'border-rose-400/40 bg-rose-400/10 text-rose-400'
              : 'border-white/[0.08] bg-ink-800/70 text-ink-200'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          {formatClock(secondsLeft)}
        </div>
      </div>

      <div className="mb-4">
        <ProgressBar value={(index / Math.max(1, questions.length)) * 100} height="h-1.5" tone={isSurvival ? 'rose' : 'violet'} />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {questions.map((q, i) => {
            const answeredQ = (answers[q.id]?.answer ?? '').trim() !== '';
            return (
              <button
                key={q.id}
                onClick={() => !isSurvival && setIndex(i)}
                disabled={isSurvival && i > index}
                aria-label={`Go to question ${i + 1}`}
                className={`h-2 rounded-full transition-all ${
                  i === index
                    ? 'w-8 bg-violet-400'
                    : answeredQ
                      ? 'w-3 bg-mint-400/70'
                      : 'w-3 bg-white/15'
                } ${!isSurvival ? 'cursor-pointer' : ''}`}
              />
            );
          })}
        </div>
      </div>

      {submitError && (
        <p className="mb-4 rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-400" role="alert">
          {submitError}
        </p>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -18 }}
          transition={{ duration: 0.22 }}
        >
          <QuestionCard
            question={current}
            index={index}
            total={questions.length}
            value={selected}
            onChange={(v) => record(current.id, v)}
            submitted={Boolean(survivalFeedback)}
            correct={survivalFeedback?.correct}
            explanation={survivalFeedback?.correct ? null : undefined}
          />
        </motion.div>
      </AnimatePresence>

      {survivalFeedback && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mt-4 rounded-2xl border p-4 ${
            survivalFeedback.correct
              ? 'border-mint-400/30 bg-mint-400/[0.08]'
              : 'border-rose-400/30 bg-rose-400/[0.08]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {survivalFeedback.correct ? (
              <ShieldAlert className="h-5 w-5 text-mint-400" />
            ) : (
              <XCircle className="h-5 w-5 text-rose-400" />
            )}
            <div>
              <p className={`text-sm font-semibold ${survivalFeedback.correct ? 'text-mint-400' : 'text-rose-400'}`}>
                {survivalFeedback.correct ? `Stage ${survivalFeedback.stage} cleared` : 'Strike — run over'}
              </p>
              <p className="text-xs text-ink-400">
                {survivalFeedback.correct ? 'Difficulty rises from here.' : 'Survival ends on the first mistake.'}
              </p>
            </div>
          </div>
        </motion.div>
      )}

      <div className="mt-5 flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0 || isSurvival || Boolean(survivalFeedback)}
          icon={<ChevronLeft className="h-4 w-4" />}
        >
          Previous
        </Button>

        {isSurvival ? (
          survivalFeedback ? (
            <Button
              size="lg"
              onClick={() => {
                if (index >= questions.length - 1) {
                  void finalizeSurvival();
                  return;
                }
                setSurvivalFeedback(null);
                setIndex((i) => i + 1);
              }}
              icon={<ChevronRight className="h-4 w-4" />}
            >
              {index >= questions.length - 1 ? 'Finish run' : 'Next stage'}
            </Button>
          ) : (
            <Button size="lg" loading={submitting} onClick={() => void submitSurvivalAnswer()}>
              Lock in answer
              <ArrowRight className="h-4 w-4" />
            </Button>
          )
        ) : index < questions.length - 1 ? (
          <Button onClick={() => setIndex((i) => i + 1)} disabled={!selected.trim()}>
            Next question
            <ChevronRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button size="lg" loading={submitting} onClick={() => void submitAll()} icon={<CheckCircle2 className="h-4 w-4" />}>
            Submit answers
          </Button>
        )}
      </div>

      {!isSurvival && (
        <div className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.05] bg-ink-900/40 px-4 py-3 text-xs text-ink-400">
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-gold-400" />
            {allAnswered
              ? 'Everything answered — submit whenever you are ready.'
              : `${questions.length - answered} question${questions.length - answered === 1 ? '' : 's'} still blank.`}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5 text-violet-300" />
            Up to {num(questions.length * 40)} XP
          </span>
        </div>
      )}
    </div>
  );
}
