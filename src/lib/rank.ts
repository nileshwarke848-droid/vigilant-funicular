import type { Tier } from './types';

export const TIERS = [
  { name: 'Bronze', min: 0, max: 1200, color: '#d98b4a', glow: 'rgba(217,139,74,0.45)' },
  { name: 'Silver', min: 1200, max: 1600, color: '#c9d6e8', glow: 'rgba(201,214,232,0.4)' },
  { name: 'Gold', min: 1600, max: 2000, color: '#f5c451', glow: 'rgba(245,196,81,0.45)' },
  { name: 'Platinum', min: 2000, max: 2400, color: '#7fe3d4', glow: 'rgba(127,227,212,0.4)' },
  { name: 'Diamond', min: 2400, max: 2800, color: '#7cc4ff', glow: 'rgba(124,196,255,0.45)' },
  { name: 'Master', min: 2800, max: 3200, color: '#c084fc', glow: 'rgba(192,132,252,0.45)' },
  { name: 'Grandmaster', min: 3200, max: 3600, color: '#ff8a8a', glow: 'rgba(255,138,138,0.45)' },
  { name: 'Math Legend', min: 3600, max: 99999, color: '#ffd166', glow: 'rgba(255,209,102,0.5)' },
] as const;

export const START_RATING = 800;

export function tierFor(rating: number): Tier {
  const r = Number(rating) || 0;
  const found = TIERS.find((t) => r >= t.min && r < t.max) || TIERS[0];
  const span = found.max - found.min;
  const divSize = span / 3;
  const idx = Math.max(0, Math.min(2, Math.floor((r - found.min) / divSize)));
  const roman = ['III', 'II', 'I'][idx];
  const apex = found.name === 'Math Legend' || found.name === 'Grandmaster';
  return {
    ...found,
    division: apex ? '' : roman,
    label: apex ? found.name : `${found.name} ${roman}`,
    short: apex ? found.name : `${found.name} ${roman}`,
    index: TIERS.indexOf(found),
  };
}

export const DIFFICULTY_STYLE: Record<string, { label: string; cls: string; dot: string }> = {
  Easy: { label: 'Easy', cls: 'text-mint-400 border-mint-400/30 bg-mint-400/10', dot: 'bg-mint-400' },
  Medium: { label: 'Medium', cls: 'text-electric-300 border-electric-400/30 bg-electric-400/10', dot: 'bg-electric-400' },
  Hard: { label: 'Hard', cls: 'text-gold-300 border-gold-400/30 bg-gold-400/10', dot: 'bg-gold-400' },
  Expert: { label: 'Expert', cls: 'text-rose-400 border-rose-400/30 bg-rose-400/10', dot: 'bg-rose-400' },
  mixed: { label: 'Mixed', cls: 'text-violet-300 border-violet-400/30 bg-violet-400/10', dot: 'bg-violet-400' },
};

export function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function num(n: number | null | undefined): string {
  return new Intl.NumberFormat('en-IN').format(Number(n) || 0);
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
