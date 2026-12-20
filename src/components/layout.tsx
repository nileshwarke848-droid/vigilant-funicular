import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Archive,
  BarChart3,
  BookOpen,
  CalendarDays,
  CalendarRange,
  Bot,
  Gamepad2,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Medal,
  Search,
  Shield,
  Swords,
  Target,
  Trophy,
  Users,
  UserRound,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useMe } from '../lib/hooks';
import { Avatar, XPBar, RankBadge } from './ui';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/academy', label: 'Academy', icon: BookOpen },
  { to: '/practice', label: 'Practice', icon: Target },
  { to: '/mistakes', label: 'Error Archive', icon: Archive },
  { to: '/daily-challenge', label: 'Daily Challenge', icon: CalendarDays },
  { to: '/ranked', label: 'Ranked Solo', icon: Trophy },
  { to: '/survival', label: 'Survival', icon: Shield },
  { to: '/social', label: 'Friends & Duels', icon: Swords },
  { to: '/rooms', label: 'Private Rooms', icon: Users },
  { to: '/leaderboard', label: 'Leaderboards', icon: BarChart3 },
  { to: '/leagues', label: 'Weekly Leagues', icon: Medal },
  { to: '/teams', label: 'Teams', icon: Users },
  { to: '/tournaments', label: 'Tournaments', icon: Trophy },
  { to: '/seasons', label: 'Seasons', icon: CalendarRange },
];

function Logo({ compact = false, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  return (
    <Link to="/" onClick={onNavigate} className="group flex items-center gap-2.5" aria-label="Math Arena home">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-electric-500 text-lg font-bold text-white shadow-[0_8px_24px_-8px_rgba(139,92,246,0.9)]">
        ∑
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block font-display text-[15px] font-bold tracking-tight text-white">
            MATH<span className="text-violet-300">ARENA</span>
          </span>
          <span className="block text-[9px] font-semibold uppercase tracking-[0.22em] text-ink-400">
            Class 9 · CBSE
          </span>
        </span>
      )}
    </Link>
  );
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const { data: me } = useMe();
  const profile = me?.profile;
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-5 pb-4">
        <Logo onNavigate={onNavigate} />
      </div>

      <nav className="scrollbar-thin flex-1 space-y-1 overflow-y-auto px-3 py-2" aria-label="Primary">
        <p className="px-3 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-500">
          Compete
        </p>
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-gradient-to-r from-violet-500/20 to-electric-500/5 text-white'
                  : 'text-ink-300 hover:bg-white/[0.04] hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-violet-400 shadow-[0_0_12px_rgba(167,139,250,0.9)]" />
                )}
                <item.icon
                  className={`h-[18px] w-[18px] shrink-0 ${isActive ? 'text-violet-300' : 'text-ink-400 group-hover:text-ink-200'}`}
                />
                {item.label}
              </>
            )}
          </NavLink>
        ))}

        {profile?.is_admin && (
          <>
            <p className="px-3 pb-1.5 pt-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-500">
              Staff
            </p>
            <NavLink
              to="/admin"
              onClick={onNavigate}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-gradient-to-r from-gold-400/15 to-transparent text-gold-300'
                    : 'text-ink-300 hover:bg-white/[0.04] hover:text-white'
                }`}
            >
              <Shield className="h-[18px] w-[18px] shrink-0 text-gold-400/70" />
              Admin Console
            </NavLink>
          </>
        )}
      </nav>

      {profile && (
        <div className="mx-3 mb-3 rounded-2xl border border-white/[0.06] bg-ink-900/70 p-3">
          <div className="mb-2 flex items-center gap-2.5">
            <Avatar emoji={profile.avatar} size="sm" />
            <div className="min-w-0 flex-1">
              <Link
                to={`/profile/${profile.gamer_tag}`}
                onClick={onNavigate}
                className="block truncate text-sm font-semibold text-white hover:text-violet-300"
              >
                {profile.gamer_tag}
              </Link>
              <RankBadge rating={profile.rating} size="sm" showRating={false} />
            </div>
          </div>
          <XPBar
            xp={profile.xp}
            level={profile.levelProgress?.level ?? profile.level}
            pct={profile.levelProgress?.pct ?? 0}
            compact
          />
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [playerSearch, setPlayerSearch] = useState('');
  const { signOut } = useAuth();
  const { data: me } = useMe();
  const navigate = useNavigate();

  const profile = me?.profile;

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 border-r border-white/[0.06] bg-ink-900/60 backdrop-blur-xl lg:block">
        <SidebarBody />
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="relative h-full w-[280px] max-w-[85vw] border-r border-white/[0.08] bg-ink-900 shadow-2xl">
            <button
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-3.5 z-10 grid h-9 w-9 place-items-center rounded-lg text-ink-300 hover:bg-white/[0.06]"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarBody onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-white/[0.06] bg-ink-950/75 px-4 backdrop-blur-xl sm:px-6">
          <button
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            className="grid h-10 w-10 place-items-center rounded-xl border border-white/[0.06] bg-ink-800/60 text-ink-200 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="lg:hidden">
            <Logo compact />
          </div>
          <form
            role="search"
            className="ml-2 hidden w-full max-w-sm items-center gap-2 rounded-xl border border-violet-400/15 bg-ink-900/80 px-3 focus-within:border-violet-400/50 md:flex"
            onSubmit={(event) => {
              event.preventDefault();
              const tag = playerSearch.trim();
              if (tag) navigate(`/profile/${encodeURIComponent(tag)}`);
            }}
          >
            <Search className="h-4 w-4 shrink-0 text-ink-500" aria-hidden="true" />
            <input
              value={playerSearch}
              onChange={(event) => setPlayerSearch(event.target.value)}
              aria-label="Search players by gamer tag"
              placeholder="Search players..."
              className="h-9 min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-ink-500 focus:outline-none"
            />
          </form>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            {profile && (
              <>
                <span className="hidden items-center gap-1.5 rounded-full border border-white/[0.08] bg-ink-800/70 px-3 py-1.5 text-xs font-semibold text-ink-200 sm:inline-flex">
                  <Zap className="h-3.5 w-3.5 text-gold-400" />
                  {profile.xp} XP
                </span>
                <RankBadge rating={profile.rating} size="sm" className="hidden md:inline-flex" />
                <Link
                  to={`/profile/${profile.gamer_tag}`}
                  className="transition-transform hover:scale-105"
                  aria-label="Your profile"
                >
                  <Avatar emoji={profile.avatar} size="sm" />
                </Link>
              </>
            )}
            <button
              onClick={async () => {
                await signOut();
                navigate('/login');
              }}
              className="grid h-10 w-10 place-items-center rounded-xl border border-white/[0.06] bg-ink-800/60 text-ink-300 transition-colors hover:border-rose-400/40 hover:text-rose-400"
              aria-label="Sign out"
            >
              <LogOut className="h-[18px] w-[18px]" />
            </button>
          </div>
        </header>
        <main className="flex-1 px-4 pt-6 pb-24 sm:px-6 md:pb-8 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
        <footer className="border-t border-white/[0.05] px-4 py-5 text-center text-xs text-ink-500 sm:px-6">
          <span className="inline-flex items-center gap-1.5">
            <Bot className="h-3.5 w-3.5" /> Math Arena · Learn. Practise. Compete. Dominate.
          </span>
        </footer>
      </div>
      <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-violet-400/15 bg-ink-950/95 px-3 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(3,5,18,.45)] backdrop-blur-xl md:hidden">
        {[
          { to: '/dashboard', label: 'Home', icon: Home },
          { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
          { to: profile ? `/profile/${profile.gamer_tag}` : '/login', label: 'Profile', icon: UserRound },
        ].map((item) => (
          <NavLink key={item.label} to={item.to} className={({ isActive }) => `flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold ${isActive ? 'text-violet-300' : 'text-ink-400 hover:text-white'}`}>
            <item.icon className="h-[18px] w-[18px]" aria-hidden="true" />{item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-violet-300/80">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export const MODE_META = {
  practice: { label: 'Practice', icon: Target, accent: 'text-electric-300' },
  ranked: { label: 'Ranked Solo', icon: Trophy, accent: 'text-gold-300' },
  survival: { label: 'Survival', icon: Shield, accent: 'text-rose-400' },
  duel: { label: 'Friend Duel', icon: Swords, accent: 'text-violet-300' },
  room: { label: 'Private Room', icon: Users, accent: 'text-mint-400' },
  match: { label: 'Match', icon: Gamepad2, accent: 'text-gold-300' },
} as const;
