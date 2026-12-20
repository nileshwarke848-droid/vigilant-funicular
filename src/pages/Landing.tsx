import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Brain,
  Gamepad2,
  Shield,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { get } from '../lib/api';
import type { Chapter, LeaderboardResponse } from '../lib/types';
import { Avatar, Badge, Button, Card, RankBadge, Spinner } from '../components/ui';
import { num } from '../lib/rank';

const MODES = [
  {
    icon: Trophy,
    title: 'Ranked Solo',
    body: 'A balanced ten-question set against a difficulty-matched opponent. Every match moves an independent Elo-style rating.',
    accent: 'from-gold-400/20',
    iconColor: 'text-gold-300',
  },
  {
    icon: Swords,
    title: 'Friend Duels',
    body: 'Challenge a friend to the same question set. Equal difficulty, server-verified scoring, one winner.',
    accent: 'from-violet-400/20',
    iconColor: 'text-violet-300',
  },
  {
    icon: Shield,
    title: 'Survival',
    body: 'Escalating difficulty, one strike and you are out. How deep can you go before the first mistake?',
    accent: 'from-rose-400/20',
    iconColor: 'text-rose-400',
  },
  {
    icon: Users,
    title: 'Private Rooms',
    body: 'Spin up a room with your own chapter, difficulty and question count, then share the six-character code.',
    accent: 'from-mint-400/20',
    iconColor: 'text-mint-400',
  },
];

const PILLARS = [
  { icon: BookOpen, title: 'Learn it properly', body: 'Every topic ships with explanations, formulas, worked examples and the mistakes that cost marks.' },
  { icon: Target, title: 'Practise deliberately', body: 'Filter by chapter, topic and difficulty. Wrong answers are tracked, reviewed and retried.' },
  { icon: Brain, title: 'Master it', body: 'Mastery is earned through evidence, not a single lucky streak. Weak topics are surfaced automatically.' },
  { icon: BarChart3, title: 'Climb the ladder', body: 'XP, levels, divisions and leaderboards that reset weekly and rank you against real classmates.' },
];

export default function Landing() {
  const board = useQuery({
    queryKey: ['landing-board'],
    queryFn: () => get<LeaderboardResponse>('/api/leaderboard?type=global&page=1'),
    staleTime: 30_000,
  });
  const curriculum = useQuery({
    queryKey: ['landing-chapters'],
    queryFn: () => get<{ chapters: Chapter[] }>('/api/curriculum'),
    staleTime: 5 * 60_000,
  });

  const top = (board.data?.entries || []).slice(0, 4);
  const chapters = (curriculum.data?.chapters || []).slice(0, 6);

  return (
    <div className="relative overflow-hidden">
      <div className="grid-lines pointer-events-none absolute inset-0" aria-hidden="true" />

      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-electric-500 text-xl font-bold text-white shadow-[0_10px_30px_-10px_rgba(139,92,246,1)]">
            ∑
          </span>
          <div className="leading-tight">
            <span className="block font-display text-base font-bold tracking-tight text-white">
              MATH<span className="text-violet-300">ARENA</span>
            </span>
            <span className="block text-[9px] font-semibold uppercase tracking-[0.24em] text-ink-400">
              Class 9 · CBSE
            </span>
          </div>
        </div>
        <nav className="hidden items-center gap-6 text-sm text-ink-300 md:flex">
          <a href="#modes" className="transition-colors hover:text-white">Modes</a>
          <a href="#curriculum" className="transition-colors hover:text-white">Curriculum</a>
          <a href="#pillars" className="transition-colors hover:text-white">Why Arena</a>
        </nav>
        <div className="flex items-center gap-2">
          <Link
            to="/login"
            className="hidden rounded-xl px-4 py-2 text-sm font-medium text-ink-200 transition-colors hover:text-white sm:block"
          >
            Sign in
          </Link>
          <Link to="/login?mode=signup">
            <Button size="sm">Get started free</Button>
          </Link>
        </div>
      </header>

      <section className="relative z-10 mx-auto grid w-full max-w-7xl gap-12 px-5 pb-20 pt-10 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:pt-16">
        <div>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <Badge tone="violet" className="mb-5">
              <Sparkles className="h-3 w-3" /> Free forever · No subscriptions
            </Badge>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06 }}
            className="font-display text-[42px] font-bold leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-[68px]"
          >
            Learn. Practise.
            <br />
            <span className="text-gradient">Compete. Dominate.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.14 }}
            className="mt-6 max-w-xl text-base leading-relaxed text-ink-300 sm:text-lg"
          >
            The competitive maths platform built for Class 9 CBSE. Master all twelve chapters, earn
            XP for genuine progress, and climb from Bronze to Math Legend.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.22 }}
            className="mt-8 flex flex-wrap items-center gap-3"
          >
            <Link to="/login?mode=signup">
              <Button size="lg" icon={<Gamepad2 className="h-5 w-5" />}>
                Create your gamer tag
              </Button>
            </Link>
            <Link to="/login">
              <Button size="lg" variant="secondary" icon={<Trophy className="h-4 w-4" />}>
                Sign in
              </Button>
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.34 }}
            className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3"
          >
            {[
              ['12', 'CBSE chapters'],
              ['4', 'Game modes'],
              ['8', 'Rank tiers'],
              ['0', 'Rupees'],
            ].map(([value, label]) => (
              <div key={label}>
                <p className="font-display text-2xl font-bold text-white">{value}</p>
                <p className="text-xs uppercase tracking-wider text-ink-500">{label}</p>
              </div>
            ))}
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.18, duration: 0.6 }}
          className="relative"
        >
          <div className="absolute -inset-6 rounded-[32px] bg-gradient-to-br from-violet-500/20 via-transparent to-electric-500/10 blur-2xl" aria-hidden="true" />
          <Card className="relative p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-gold-400" />
                <h2 className="text-sm font-semibold text-white">Global Leaderboard</h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-mint-400/25 bg-mint-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-mint-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint-400" /> Live
              </span>
            </div>

            {board.isLoading ? (
              <div className="space-y-2 py-8">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="skeleton h-16 w-full" />
                ))}
              </div>
            ) : board.isError ? (
              <p className="py-10 text-center text-sm text-ink-400">Leaderboard is warming up. Sign in to compete.</p>
            ) : top.length === 0 ? (
              <p className="py-10 text-center text-sm text-ink-400">No players yet — be the first on the board.</p>
            ) : (
              <ol className="space-y-2">
                {top.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center gap-3 rounded-xl border border-white/[0.05] bg-ink-900/60 px-3 py-2.5"
                  >
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg font-display text-xs font-bold ${
                        entry.position === 1
                          ? 'bg-gold-400/20 text-gold-300'
                          : entry.position === 2
                            ? 'bg-white/10 text-ink-200'
                            : entry.position === 3
                              ? 'bg-orange-400/15 text-orange-300'
                              : 'bg-white/[0.04] text-ink-400'
                      }`}
                    >
                      {entry.position}
                    </span>
                    <Avatar emoji={entry.avatar} size="xs" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">{entry.gamerTag}</p>
                      <p className="text-[11px] text-ink-500">Level {entry.level}</p>
                    </div>
                    <RankBadge rating={entry.rating} size="sm" showRating={false} />
                  </li>
                ))}
              </ol>
            )}

            <Link
              to="/leaderboard"
              className="mt-4 flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] py-2 text-xs font-semibold text-ink-300 transition-colors hover:border-violet-400/40 hover:text-white"
            >
              View full leaderboard <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Card>

          <div className="mt-4 grid grid-cols-3 gap-3">
            {[
              { icon: Trophy, label: 'Top rating', value: top[0] ? num(top[0].rating) : '—' },
              { icon: Users, label: 'On the ladder', value: board.data ? num(board.data.total) : '—' },
              { icon: Zap, label: 'Leader XP', value: top[0] ? num(top[0].xp) : '—' },
            ].map((s) => (
              <div key={s.label} className="card px-3 py-3 text-center">
                <s.icon className="mx-auto mb-1 h-4 w-4 text-violet-300" />
                <p className="truncate font-display text-sm font-bold text-white">{s.value}</p>
                <p className="truncate text-[10px] uppercase tracking-wider text-ink-500">{s.label}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      <section id="modes" className="relative z-10 border-y border-white/[0.05] bg-ink-900/40 py-16 backdrop-blur-sm sm:py-20">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-8">
          <div className="mb-10 max-w-2xl">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-violet-300/80">Game modes</p>
            <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Four ways to prove it
            </h2>
            <p className="mt-2 text-sm text-ink-400">
              Every mode writes to the same profile. XP, mastery and rating all move together.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MODES.map((m, i) => (
              <motion.div
                key={m.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ delay: i * 0.06 }}
              >
                <Card hover className="h-full p-5">
                  <div
                    className={`mb-4 grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-gradient-to-br ${m.accent} to-transparent`}
                  >
                    <m.icon className={`h-5 w-5 ${m.iconColor}`} />
                  </div>
                  <h3 className="text-base font-semibold text-white">{m.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-400">{m.body}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="curriculum" className="relative z-10 mx-auto w-full max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-electric-300/80">
              Mathematics Academy
            </p>
            <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
              The full Class 9 syllabus, in order
            </h2>
          </div>
          <Link to="/academy">
            <Button variant="secondary" size="sm" icon={<ArrowRight className="h-3.5 w-3.5" />}>
              Open the Academy
            </Button>
          </Link>
        </div>

        {curriculum.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="skeleton h-24" />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {chapters.map((c) => (
              <Link
                key={c.id}
                to={`/chapter/${c.id}`}
                className="card card-hover group flex items-center gap-4 p-4"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/10 bg-ink-900/80 text-2xl">
                  {c.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">{c.title}</p>
                  <p className="line-clamp-1 text-xs text-ink-500">{c.description}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-ink-600 transition-all group-hover:translate-x-1 group-hover:text-violet-300" />
              </Link>
            ))}
          </div>
        )}
      </section>

      <section id="pillars" className="relative z-10 border-t border-white/[0.05] bg-ink-900/40 py-16 backdrop-blur-sm sm:py-20">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-8">
          <div className="mb-10 max-w-2xl">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-300/80">The loop</p>
            <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Built like a game. Serious about the maths.
            </h2>
          </div>
          <div className="grid gap-px overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.07] sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map((p) => (
              <div key={p.title} className="bg-ink-900/95 p-6">
                <p.icon className="mb-3 h-5 w-5 text-violet-300" />
                <h3 className="text-sm font-semibold text-white">{p.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-400">{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto w-full max-w-4xl px-5 py-16 text-center sm:py-24">
        <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">
          Your first match starts <span className="text-gradient">now</span>
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink-400">
          Pick a gamer tag, choose a chapter and play. No card details, no trial timer, no paywall.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link to="/login?mode=signup">
            <Button size="lg" icon={<Zap className="h-5 w-5" />}>
              Start free
            </Button>
          </Link>
          <Link to="/login">
            <Button size="lg" variant="ghost">
              I already have an account
            </Button>
          </Link>
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/[0.05] px-5 py-8 text-center text-xs text-ink-500 sm:px-8">
        Math Arena · A free competitive maths platform for Class 9 CBSE students
      </footer>
    </div>
  );
}
