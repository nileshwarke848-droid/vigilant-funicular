import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Clock3, Crown, Trophy, Zap } from 'lucide-react';
import { PageHeader } from '../components/layout';
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, LoadingBlock } from '../components/ui';
import { get, post } from '../lib/api';
import { formatDuration } from '../lib/rank';

interface DailyPayload {
  day: string;
  unavailable?: boolean;
  message?: string;
  entry: { id: string; status: string; total: number; correct: number; accuracy: number; time_ms: number } | null;
  leaderboard: Array<{ position: number; gamerTag: string; avatar: string; correct: number; total: number; accuracy: number; timeMs: number }>;
}

export default function DailyChallengePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const daily = useQuery({ queryKey: ['dailyChallenge'], queryFn: () => get<DailyPayload>('/api/daily-challenge') });

  const start = async () => {
    setError(null);
    try {
      const result = await post<DailyPayload & { questions: unknown[] }>('/api/daily-challenge');
      await queryClient.invalidateQueries({ queryKey: ['dailyChallenge'] });
      if (result.entry?.status === 'completed') return;
      navigate(`/play/daily/${result.entry?.id}`, { state: { payload: result } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start today’s challenge.');
    }
  };

  if (daily.isLoading) return <LoadingBlock label="Loading today’s challenge" />;
  if (daily.isError) return <ErrorState message={daily.error.message || 'Could not load the daily challenge.'} onRetry={() => void daily.refetch()} />;
  const data = daily.data;
  if (!data) return null;

  return (
    <div className="animate-fade-up">
      <PageHeader eyebrow="One challenge · Same questions for everyone" title="Daily math challenge" description="A fresh five-question set every day. Accuracy decides the standings; completion time only breaks exact ties." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="relative overflow-hidden p-6 sm:p-8">
          <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-16 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl" />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2"><Badge tone="violet"><CalendarDays className="mr-1 h-3 w-3" /> {data.day}</Badge><Badge tone="gold">5 questions</Badge><Badge>10 min target</Badge></div>
            <h2 className="mt-5 font-display text-2xl font-bold text-white">Your daily proving ground</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-300">The question set is fixed for the day so every score is comparable. Your best and only submitted attempt counts; review explanations after you finish.</p>
            {error && <p role="alert" className="mt-4 rounded-xl border border-rose-400/25 bg-rose-400/10 p-3 text-sm text-rose-300">{error}</p>}
            {data.unavailable ? <p role="status" className="mt-5 rounded-xl border border-white/10 p-4 text-sm text-ink-300">{data.message}</p> : data.entry?.status === 'completed' ? (
              <div className="mt-5 rounded-2xl border border-mint-400/20 bg-mint-400/[.06] p-4">
                <p className="flex items-center gap-2 text-sm font-bold text-mint-300"><Trophy className="h-4 w-4" /> Today’s challenge complete</p>
                <p className="mt-1 text-sm text-ink-200">{data.entry.correct}/{data.entry.total} correct · {data.entry.accuracy}% accuracy · {formatDuration(data.entry.time_ms)}</p>
              </div>
            ) : (
              <Button size="lg" className="mt-6 w-full sm:w-auto" onClick={() => void start()} icon={<Zap className="h-4 w-4" />}>
                {data.entry?.status === 'active' ? 'Continue today’s challenge' : 'Start today’s challenge'}
              </Button>
            )}
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {[['Accuracy first', 'Correct answers determine your score.'], ['One entry', 'You cannot replace a submitted result.'], ['Daily reset', 'A new shared set arrives each day.']].map(([title, body]) => <div key={title} className="rounded-xl border border-white/[.06] bg-ink-900/50 p-3"><p className="text-xs font-bold text-white">{title}</p><p className="mt-1 text-[11px] leading-relaxed text-ink-500">{body}</p></div>)}
            </div>
          </div>
        </Card>
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2"><Crown className="h-4 w-4 text-gold-300" /><h2 className="font-display text-base font-bold text-white">Today’s standings</h2></div>
          {!data.leaderboard.length ? <EmptyState icon={<Trophy className="h-6 w-6 text-violet-300" />} title="Be the first on the board" body="Complete today’s challenge to post a score." /> : <ol className="space-y-2">{data.leaderboard.map((player) => <li key={`${player.position}-${player.gamerTag}`} className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 ${player.position <= 3 ? 'border-gold-400/20 bg-gold-400/[.04]' : 'border-white/[.05] bg-ink-900/40'}`}><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-black ${player.position === 1 ? 'bg-gold-400/20 text-gold-200' : player.position === 2 ? 'bg-slate-300/15 text-slate-200' : player.position === 3 ? 'bg-orange-500/15 text-orange-300' : 'bg-white/[.04] text-ink-400'}`}>{player.position}</span><Avatar emoji={player.avatar} size="xs" /><span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">{player.gamerTag}</span><span className="text-right text-[11px] tabular-nums text-ink-300">{player.correct}/{player.total}<span className="ml-1 hidden text-ink-500 sm:inline">· {player.accuracy}%</span></span>{player.position === 1 ? <Clock3 className="h-3.5 w-3.5 text-gold-300" aria-label="Fastest among tied scores" /> : <span className="w-3.5" />}</li>)}</ol>}
          <p className="mt-4 text-[10px] leading-relaxed text-ink-500">Standings sort by accuracy, then correct answers, then completion time. Only completed entries appear.</p>
        </Card>
      </div>
    </div>
  );
}
