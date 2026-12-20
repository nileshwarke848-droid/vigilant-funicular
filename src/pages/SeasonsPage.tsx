import { useQuery } from '@tanstack/react-query';
import { CalendarRange, History, Trophy } from 'lucide-react';
import { Card, SectionTitle } from '../components/ui';
import { PageHeader } from '../components/layout';
import { get } from '../lib/api';

interface Standing { position: number; gamerTag: string; avatar: string; rating: number; points: number }
interface Season { id: number; slug: string; title: string; starts_at: string; ends_at: string; status: string; standings: Standing[] }
interface SeasonsData { current: Season | null; history: Season[] }

function Standings({ items }: { items: Standing[] }) {
  if (!items.length) return <p className="py-5 text-center text-sm text-ink-500">No season points yet. Earn XP in practice and matches to appear here.</p>;
  return <ol className="space-y-2">{items.map((row) => <li key={`${row.position}-${row.gamerTag}`} className="flex items-center gap-3 rounded-xl border border-white/[.05] bg-ink-900/40 p-3"><span className="w-7 text-center text-sm font-black text-ink-500">{row.position}</span><span className="text-xl" aria-hidden="true">{row.avatar}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">{row.gamerTag}</span><span className="text-right"><strong className="block text-sm text-white">{row.points.toLocaleString()} XP</strong><small className="text-[10px] text-ink-500">{row.rating} rating</small></span></li>)}</ol>;
}

export default function SeasonsPage() {
  const { data, isLoading, isError } = useQuery({ queryKey: ['seasons'], queryFn: () => get<SeasonsData>('/api/seasons'), refetchInterval: 60_000 });
  return <div className="page-shell space-y-6"><PageHeader eyebrow="Season competition" title="Seasons" description="Quarterly competition rewards consistent learning. Your season total combines weekly XP; completed seasons keep a final standings archive." />
    {isLoading ? <Card className="p-6"><p className="text-sm text-ink-400">Loading season standings…</p></Card> : isError ? <Card className="p-6"><p role="alert" className="text-sm text-rose-300">Season data could not be loaded.</p></Card> : <>
      {data?.current && <Card className="p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[.18em] text-emerald-300"><CalendarRange size={13}/> Current season</p><h2 className="mt-1 text-2xl font-black text-white">{data.current.title}</h2><p className="mt-1 text-xs text-ink-500">{new Date(data.current.starts_at).toLocaleDateString('en-IN')} – {new Date(data.current.ends_at).toLocaleDateString('en-IN')}</p></div><Trophy className="h-7 w-7 text-yellow-300"/></div><div className="mt-5"><SectionTitle eyebrow="Season total" title="Top learners"/><Standings items={data.current.standings}/></div></Card>}
      <Card className="p-5"><SectionTitle eyebrow="Archived results" title="Completed seasons"/><div className="mt-4 space-y-4">{data?.history.map((season) => <details key={season.id} className="rounded-xl border border-white/[.06] bg-ink-900/40 p-4"><summary className="flex cursor-pointer list-none items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-electric-300"><History size={16} className="text-electric-200"/><span className="flex-1 font-semibold text-white">{season.title}</span><span className="text-xs text-ink-500">{new Date(season.starts_at).toLocaleDateString('en-IN')} – {new Date(season.ends_at).toLocaleDateString('en-IN')}</span></summary><div className="mt-4"><Standings items={season.standings}/></div></details>)}{!data?.history.length && <p className="py-6 text-center text-sm text-ink-500">The season archive appears after the first quarter closes.</p>}</div></Card>
    </>}
  </div>;
}
