import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Crosshair,
  Flame,
  Shield,
  Swords,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingBlock,
  ProgressBar,
  RankBadge,
  SectionTitle,
  XPBar,
} from '../components/ui';
import { useClaimMission, useDashboard, useLeaderboard } from '../lib/hooks';
import { num, timeAgo, formatDuration, tierFor } from '../lib/rank';
import { DIFFICULTY_STYLE } from '../lib/rank';

const MODE_ICON: Record<string, typeof Target> = {
  practice: Target,
  ranked: Trophy,
  survival: Shield,
  duel: Users,
  room: Users,
};

export default function Dashboard() {
  const { data, isLoading, isError, error, refetch } = useDashboard();
  const claim = useClaimMission();
  const leaderboard = useLeaderboard('global', 1);

  if (isLoading) return <LoadingBlock label="Loading your arena" />;
  if (isError) return <ErrorState message={error?.message || 'Could not load the dashboard.'} onRetry={() => refetch()} />;
  if (!data?.onboarded) {
    return (
      <EmptyState
        icon={<Sparkles className="h-7 w-7 text-violet-300" />}
        title="Setting up your profile"
        body="Your gamer tag is being created. Refresh the page to start playing."
        action={<Button onClick={() => refetch()}>Refresh</Button>}
      />
    );
  }

  const { profile } = data;
  const tier = profile.tier || tierFor(profile.rating);
  const lp = profile.levelProgress;

  return (
    <div className="animate-fade-up space-y-6">
      <div className="card relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-20 right-40 h-56 w-56 rounded-full bg-electric-500/10 blur-3xl" aria-hidden="true" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <Avatar emoji={profile.avatar} size="xl" className="text-5xl" />
            <div>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-400">
                Welcome back
              </p>
              <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">{profile.gamer_tag}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <RankBadge rating={profile.rating} />
                <Badge tone="violet">Level {profile.level}</Badge>
                {profile.is_admin && <Badge tone="gold">Administrator</Badge>}
              </div>
            </div>
          </div>

          <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4 lg:w-auto lg:min-w-[520px]">
            {[
              { label: 'Rating', value: num(profile.rating), hint: tier.label, icon: Trophy },
              { label: 'Accuracy', value: `${profile.accuracy ?? 0}%`, hint: `${num(profile.attempts)} attempts`, icon: Target },
              { label: 'Total XP', value: num(profile.xp), hint: `Level ${profile.level}`, icon: Zap },
              { label: 'Today', value: `${num(data.today.xp)} XP`, hint: data.dayKey, icon: Flame },
 ].map((s) => (
              <div key={s.label} className="rounded-xl border border-white/[0.06] bg-ink-900/70 px-3 py-3">
                <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                  <s.icon className="h-3 w-3 text-violet-300" />
                  {s.label}
                </div>
                <p className="font-display text-lg font-bold text-white">{s.value}</p>
                <p className="truncate text-[11px] text-ink-500">{s.hint}</p>
              </div>
            ))}
          </div>
        </div>

        {lp && (
          <div className="relative mt-6 rounded-2xl border border-white/[0.06] bg-ink-900/60 p-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold text-violet-300">Level {lp.level} progress</span>
              <span className="text-ink-400">
                {num(lp.into)} / {num(lp.span)} XP to level {lp.level + 1}
              </span>
            </div>
            <XPBar xp={lp.xp} level={lp.level} pct={lp.pct} compact />
          </div>
        )}
      </div>

      <section aria-label="Play modes" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { title: 'Quick Play', subtitle: 'Jump into a ranked match', label: 'Ranked Solo', to: '/ranked', icon: Swords, tone: 'gold' },
          { title: 'Practice Mode', subtitle: 'Sharpen skills at your pace', label: 'Start Practice', to: '/practice', icon: BookOpen, tone: 'blue' },
          { title: 'Friend Duels', subtitle: 'Challenge your friends', label: 'Find Friends', to: '/social', icon: Users, tone: 'violet' },
          { title: 'Survival Mode', subtitle: 'How long can you last?', label: 'Play Survival', to: '/survival', icon: Shield, tone: 'green' },
        ].map((mode) => (
          <article key={mode.title} className={`group relative overflow-hidden rounded-2xl border bg-ink-850/85 p-4 transition duration-200 hover:-translate-y-0.5 ${mode.tone === 'gold' ? 'border-gold-400/30 hover:shadow-[0_12px_34px_-20px_rgba(245,185,66,.65)]' : mode.tone === 'blue' ? 'border-electric-400/30 hover:shadow-[0_12px_34px_-20px_rgba(59,130,246,.65)]' : mode.tone === 'green' ? 'border-mint-400/30 hover:shadow-[0_12px_34px_-20px_rgba(16,185,129,.55)]' : 'border-violet-400/30 hover:shadow-[0_12px_34px_-20px_rgba(139,92,246,.65)]'}`}>
            <div className="flex items-center gap-3">
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${mode.tone === 'gold' ? 'bg-gold-400/15 text-gold-300' : mode.tone === 'blue' ? 'bg-electric-400/15 text-electric-300' : mode.tone === 'green' ? 'bg-mint-400/15 text-mint-400' : 'bg-violet-400/15 text-violet-300'}`}>
                <mode.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0"><h2 className="text-sm font-bold text-white">{mode.title}</h2><p className="mt-0.5 truncate text-[11px] text-ink-400">{mode.subtitle}</p></div>
            </div>
            <Link to={mode.to} className={`mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 ${mode.tone === 'gold' ? 'bg-gradient-to-r from-gold-400 to-yellow-500 text-ink-950 hover:brightness-110' : mode.tone === 'blue' ? 'bg-gradient-to-r from-blue-500 to-electric-500 text-white hover:brightness-110' : mode.tone === 'green' ? 'bg-gradient-to-r from-emerald-500 to-green-400 text-ink-950 hover:brightness-110' : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white hover:brightness-110'}`}>
              {mode.label}<ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </article>
        ))}
      </section>

      <Link to="/daily-challenge" className="group flex flex-col gap-3 rounded-2xl border border-violet-400/25 bg-gradient-to-r from-violet-600/15 via-ink-850 to-electric-500/10 p-4 transition hover:border-violet-300/45 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <span className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-400/15 text-violet-200"><CalendarDays className="h-5 w-5" /></span><span><strong className="block text-sm text-white">Daily math challenge</strong><span className="mt-0.5 block text-xs text-ink-400">Same five questions for everyone. Accuracy decides the standings.</span></span></span>
        <span className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 text-xs font-bold text-white transition group-hover:bg-violet-500">Take today’s challenge <ArrowRight className="h-3.5 w-3.5" /></span>
      </Link>

      <section aria-label="Global leaderboard preview" className="card overflow-hidden p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-violet-300">Arena standings</p><h2 className="mt-1 font-display text-lg font-bold text-white">Global leaderboard</h2></div>
          <Link to="/leaderboard" className="inline-flex items-center gap-1 rounded-lg border border-violet-400/20 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-400/10">View all <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
        {leaderboard.isLoading ? <div className="skeleton h-24" aria-label="Loading leaderboard" /> : leaderboard.isError ? <p role="status" className="text-sm text-ink-400">Leaderboard preview is temporarily unavailable. <Link to="/leaderboard" className="text-violet-300 underline">Open leaderboard</Link></p> : leaderboard.data?.entries.length ? (
          <ol className="grid gap-2 md:grid-cols-3">
            {leaderboard.data.entries.slice(0, 3).map((player) => (
              <li key={player.id} className={`flex min-w-0 items-center gap-3 rounded-xl border px-3 py-3 ${player.id === profile.id ? 'border-gold-400/40 bg-gold-400/[.08]' : 'border-white/[.06] bg-ink-900/50'}`}>
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg font-display text-sm font-black ${player.position === 1 ? 'bg-gold-400/20 text-gold-300' : player.position === 2 ? 'bg-slate-300/15 text-slate-200' : 'bg-orange-400/15 text-orange-300'}`}>{player.position}</span>
                <Avatar emoji={player.avatar} size="xs" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">{player.gamerTag}{player.id === profile.id ? <span className="ml-1 text-[10px] text-violet-300">YOU</span> : null}</span>
                <span className="tabular-nums text-sm font-bold text-gold-300">{num(player.rating)}</span>
              </li>
            ))}
          </ol>
        ) : <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-ink-400">No global rankings yet. Complete a rated match to be listed.</p>}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-6">
          {/* Missions */}
          <Card className="p-5 sm:p-6">
            <SectionTitle
              eyebrow="Daily missions"
              title="Today's objectives"
              action={<Badge tone="gold">Resets at midnight IST</Badge>}
            />
            {data.missions.length === 0 ? (
              <EmptyState
                icon="🎯"
                title="No missions yet"
                body="Open the missions panel to generate today's objectives."
                action={<Link to="/practice"><Button size="sm">Start practising</Button></Link>}
              />
            ) : (
              <ul className="space-y-2.5">
                {data.missions.slice(0, 4).map((m) => {
                  const done = m.progress >= m.target;
                  return (
                    <li
                      key={m.id}
                      className="flex items-center gap-3 rounded-xl border border-white/[0.05] bg-ink-900/50 p-3"
                    >
                      <span className="text-xl">{m.icon}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">{m.title}</p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <ProgressBar
                            value={(m.progress / Math.max(1, m.target)) * 100}
                            height="h-1.5"
                            tone={done ? 'mint' : 'violet'}
                          />
                          <span className="shrink-0 text-[11px] tabular-nums text-ink-400">
                            {m.progress}/{m.target}
                          </span>
                        </div>
                      </div>
                      {m.claimed ? (
                        <Badge tone="mint">Claimed</Badge>
                      ) : done ? (
                        <Button
                          size="sm"
                          variant="gold"
                          loading={claim.isPending}
                          onClick={() => claim.mutate(m.id)}
                        >
                          Claim {m.xpReward} XP
                        </Button>
                      ) : (
                        <span className="text-xs font-semibold text-ink-500">+{m.xpReward} XP</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* Recent sessions */}
          <Card className="p-5 sm:p-6">
            <SectionTitle
              eyebrow="History"
              title="Recent matches"
              action={
                <Link to="/leaderboard" className="inline-flex items-center gap-1 text-xs font-medium text-electric-300 hover:text-electric-200">
                  Leaderboards <ArrowRight className="h-3 w-3" />
                </Link>
              }
            />
            {data.sessions.length === 0 ? (
              <EmptyState
                icon={<Target className="h-7 w-7 text-violet-300" />}
                title="Nothing played yet"
                body="Your match history, accuracy and XP earned will appear here after your first session."
                action={
                  <Link to="/practice">
                    <Button size="sm">Play your first set</Button>
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-white/[0.05]">
                {data.sessions.map((s) => {
                  const Icon = MODE_ICON[s.mode] || Target;
                  const ds = DIFFICULTY_STYLE[s.difficulty] || DIFFICULTY_STYLE.mixed;
                  return (
                    <li key={s.id} className="flex items-center gap-3 py-3">
                      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${ds.cls}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium capitalize text-white">
                          {s.mode} · {s.correct}/{s.total} correct
                        </p>
                        <p className="text-[11px] text-ink-500">
                          {timeAgo(s.started_at)} · {formatDuration(s.time_ms)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-gold-300">+{s.xp_earned} XP</p>
                        <p className="text-[11px] text-ink-400">{s.accuracy}%</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* Weakest topics */}
          <Card className="p-5 sm:p-6">
            <SectionTitle eyebrow="Diagnostics" title="Where you lose marks" />
            {data.weakest.length === 0 ? (
              <EmptyState
                icon={<Crosshair className="h-7 w-7 text-violet-300" />}
                title="Not enough data yet"
                body="Answer a few questions in each topic and we will rank your weakest areas automatically."
              />
            ) : (
              <ul className="space-y-3">
                {data.weakest.map((w) => (
                  <li key={w.topicId}>
                    <div className="mb-1 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">{w.title}</p>
                        <p className="text-[11px] text-ink-500">{w.chapterTitle}</p>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-rose-400">{Math.round(w.mastery)}% mastery</span>
                    </div>
                    <ProgressBar value={w.mastery} tone="rose" height="h-1.5" />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {/* Weekly summary */}
          <Card className="p-5">
            <SectionTitle eyebrow="This week" title="Weekly summary" />
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: 'XP', value: num(data.weekly.xp) },
                { label: 'Questions', value: num(data.weekly.questions) },
                { label: 'Correct', value: num(data.weekly.correct) },
            ].map((s) => (
                <div key={s.label} className="rounded-xl border border-white/[0.06] bg-ink-900/60 py-3">
                  <p className="font-display text-lg font-bold text-white">{s.value}</p>
                  <p className="text-[10px] uppercase tracking-wider text-ink-500">{s.label}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-ink-900/40 px-3 py-2.5">
              <TrendingUp className="h-4 w-4 text-mint-400" />
              <p className="text-xs text-ink-300">
                Weekly boards reset every Monday at 00:00 IST.
              </p>
            </div>
          </Card>

          {/* Recommended */}
          <Card className="p-5">
            <SectionTitle eyebrow="Up next" title="Recommended practice" />
            {data.recommended.length === 0 ? (
              <p className="text-sm text-ink-400">You have covered every topic. Push for mastery instead.</p>
            ) : (
              <ul className="space-y-2">
                {data.recommended.map((r) => (
                  <li key={r.topicId}>
                    <Link
                      to={`/practice?topicId=${r.topicId}`}
                      className="group flex items-center gap-3 rounded-xl border border-white/[0.05] bg-ink-900/50 p-3 transition-colors hover:border-violet-400/30"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/[0.04] text-lg">
                        {r.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white">{r.title}</p>
                        <p className="truncate text-[11px] text-ink-500">{r.chapterTitle}</p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-ink-600 transition-all group-hover:translate-x-1 group-hover:text-violet-300" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Friends preview */}
          <Card className="p-5">
            <SectionTitle
              eyebrow="Squad"
              title="Friends standings"
              action={
                <Link to="/social" className="inline-flex items-center gap-1 text-xs font-medium text-electric-300 hover:text-electric-200">
                  Manage <ArrowRight className="h-3 w-3" />
                </Link>
              }
            />
            {data.friendsPreview.length <= 1 ? (
              <EmptyState
                icon={<Users className="h-6 w-6 text-violet-300" />}
                title="No friends yet"
                body="Add classmates by gamer tag to duel them and compare ratings."
                action={<Link to="/social"><Button size="sm" variant="secondary">Find players</Button></Link>}
              />
            ) : (
              <ul className="space-y-2">
                {data.friendsPreview.map((f, i) => (
                  <li
                    key={f.id}
                    className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 ${f.isMe ? 'border border-violet-400/25 bg-violet-400/[0.08]' : ''}`}
                  >
                    <span className="w-4 text-center font-display text-xs font-bold text-ink-500">{i + 1}</span>
                    <Avatar emoji={f.avatar} size="xs" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">
                        {f.gamer_tag} {f.isMe && <span className="text-violet-300">(you)</span>}
                      </p>
                    </div>
                    <RankBadge rating={f.rating} size="sm" showRating={false} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Achievements */}
          <Card className="p-5">
            <SectionTitle eyebrow="Trophy cabinet" title="Recent achievements" />
            {data.recentAchievements.length === 0 ? (
              <p className="text-sm text-ink-400">
                Earn your first badge by finishing a five-question session at 60% or better.
              </p>
            ) : (
              <ul className="space-y-2">
                {data.recentAchievements.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 rounded-xl border border-gold-400/15 bg-gold-400/[0.05] p-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-400/15 text-lg">
                      {a.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gold-200">{a.name}</p>
                      <p className="truncate text-[11px] text-ink-500">{a.description}</p>
                    </div>
                    <Award className="ml-auto h-4 w-4 shrink-0 text-gold-400" />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Chapter mastery */}
          <Card className="p-5">
            <SectionTitle
              eyebrow="Curriculum"
              title="Chapter mastery"
              action={
                <Link to="/academy" className="inline-flex items-center gap-1 text-xs font-medium text-electric-300 hover:text-electric-200">
                  Academy <ArrowRight className="h-3 w-3" />
                </Link>
              }
            />
            <ul className="max-h-80 space-y-2.5 overflow-y-auto pr-1 scrollbar-thin">
              {data.chapters.map((c) => (
                <li key={c.id}>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 text-xs text-ink-200">
                      <span>{c.icon}</span>
                      <span className="truncate">{c.title}</span>
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-ink-400">{Math.round(c.mastery ?? 0)}%</span>
                  </div>
                  <ProgressBar value={c.mastery ?? 0} height="h-1" tone={(c.mastery ?? 0) > 60 ? 'mint' : 'violet'} />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
