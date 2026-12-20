import { useQuery } from '@tanstack/react-query';
import { CalendarClock, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';
import { Card, SectionTitle } from '../components/ui';
import { PageHeader } from '../components/layout';
import { get } from '../lib/api';

interface LeagueData {
  enrolled: boolean;
  weekKey: string;
  message?: string;
  league?: string;
  division?: string;
  points?: number;
  position?: number | null;
  cohortSize?: number;
  promotionZone?: boolean;
  demotionZone?: boolean;
  requiresFiveQuestions?: boolean;
  standings?: Array<{ position: number; gamerTag: string; avatar: string; skillScore: number; rating: number }>;
}

const tierColors: Record<string, string> = {
  Bronze: 'text-amber-300', Silver: 'text-slate-200', Gold: 'text-yellow-300', Platinum: 'text-cyan-200', Diamond: 'text-violet-200', Master: 'text-rose-200', Champion: 'text-orange-200',
};

export default function LeaguesPage() {
  const { data, isLoading, isError } = useQuery({ queryKey: ['leagues'], queryFn: () => get<LeagueData>('/api/leagues'), refetchInterval: 30_000 });
  return (
    <div className="page-shell space-y-6">
      <PageHeader eyebrow="Weekly competition" title="Leagues" description="Compete in a skill-based division. Five unique practice questions qualify your weekly score." />
      {isLoading ? <Card className="p-6"><p className="text-sm text-ink-400">Loading your division…</p></Card> : isError ? <Card className="p-6"><p role="alert" className="text-sm text-rose-300">League standings could not be loaded. Try again shortly.</p></Card> : !data?.enrolled ? <Card className="p-6"><SectionTitle eyebrow="Weekly qualification" title="Build your standing" /><p className="mt-3 text-sm leading-6 text-ink-400">{data?.message || 'Complete five unique questions this week to enter the division standings. Your skill score rewards accuracy and question difficulty.'}</p><a href="/play/practice" className="mt-5 inline-flex rounded-xl bg-electric-300 px-4 py-2.5 text-sm font-bold text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">Start practice</a></Card> : <>
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><p className="text-xs uppercase tracking-[.18em] text-ink-500">Your division</p><h2 className={`mt-2 text-3xl font-black ${tierColors[data.league || ''] || 'text-white'}`}>{data.league} <span className="text-white/70">{data.division}</span></h2><p className="mt-2 text-sm text-ink-400">{data.position ? `Rank ${data.position} of ${data.cohortSize}` : 'Complete five unique questions to qualify'}</p></div>
            <div className="text-right"><p className="text-3xl font-black text-white">{data.points ?? 0}</p><p className="text-[11px] uppercase tracking-wider text-ink-500">Skill points</p></div>
          </div>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-ink-800"><div className="h-full rounded-full bg-electric-300" style={{ width: `${Math.min(100, Math.max(0, (data.position && data.cohortSize ? (1 - (data.position - 1) / data.cohortSize) * 100 : 0)))}%` }} /></div>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">{data.promotionZone && <span className="inline-flex items-center gap-1 text-emerald-300"><TrendingUp size={14} /> Promotion zone</span>}{data.demotionZone && <span className="inline-flex items-center gap-1 text-rose-300"><TrendingDown size={14} /> Relegation zone</span>}{data.requiresFiveQuestions && <span className="text-ink-400">5 unique questions needed to qualify</span>}<span className="ml-auto inline-flex items-center gap-1 text-ink-500"><CalendarClock size={14} /> Week of {data.weekKey}</span></div>
        </Card>
        <Card className="p-5"><SectionTitle eyebrow="Division" title="Weekly standings" /><p className="mb-4 mt-1 text-xs text-ink-500"><ShieldCheck className="mr-1 inline h-3.5 w-3.5" /> Promotion and relegation are based on the top and bottom 20% after five qualified players.</p><ol className="space-y-2">{data.standings?.map((player) => <li key={player.gamerTag} className={`flex items-center gap-3 rounded-xl border px-3 py-3 ${player.position === data.position ? 'border-electric-300/30 bg-electric-300/[.06]' : 'border-white/[.05] bg-ink-900/40'}`}><span className="w-7 text-center text-sm font-black text-ink-400">{player.position}</span><span className="text-xl" aria-hidden="true">{player.avatar}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">{player.gamerTag}{player.position === data.position ? ' · You' : ''}</span><span className="text-right"><strong className="block text-sm text-white">{player.skillScore.toFixed(1)}</strong><small className="text-[10px] text-ink-500">skill points</small></span></li>)}</ol>{!data.standings?.length && <p className="py-8 text-center text-sm text-ink-500">No qualifying players in your division yet.</p>}</Card>
      </>}
    </div>
  );
}
