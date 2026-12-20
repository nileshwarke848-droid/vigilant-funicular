import { forwardRef, useEffect, useState } from 'react';
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { tierFor, num } from '../lib/rank';
import { RankCrest } from './arena/RankCrest';
import type { Tier } from '../lib/types';

/* ------------------------------------------------------------------ *
 * Buttons
 * ------------------------------------------------------------------ */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold';
type Size = 'sm' | 'md' | 'lg' | 'icon';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-gradient-to-r from-violet-600 to-electric-500 text-white shadow-[0_10px_30px_-12px_rgba(139,92,246,0.9)] hover:brightness-110',
  secondary:
    'border border-white/10 bg-ink-800/90 text-ink-100 hover:border-violet-400/40 hover:bg-ink-750',
  ghost: 'text-ink-300 hover:bg-white/[0.05] hover:text-white',
  danger: 'border border-rose-400/30 bg-rose-400/10 text-rose-400 hover:bg-rose-400/20',
  gold: 'bg-gradient-to-r from-gold-400 to-gold-500 text-ink-950 font-semibold hover:brightness-105',
};

const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-sm gap-1.5 rounded-lg',
  md: 'h-11 px-5 text-sm gap-2 rounded-xl',
  lg: 'h-13 px-7 text-base gap-2.5 rounded-xl',
  icon: 'h-10 w-10 justify-center rounded-xl',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon, className = '', children, disabled, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={`inline-flex select-none items-center justify-center font-medium transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 ${
        VARIANTS[variant]
      } ${SIZES[size]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
});

/* ------------------------------------------------------------------ *
 * Surfaces
 * ------------------------------------------------------------------ */

export function Card({
  children,
  className = '',
  hover = false,
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return <div className={`card ${hover ? 'card-hover' : ''} ${className}`}>{children}</div>;
}

export function SectionTitle({
  eyebrow,
  title,
  action,
  className = '',
}: {
  eyebrow?: string;
  title: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`mb-4 flex items-end justify-between gap-4 ${className}`}>
      <div>
        {eyebrow && (
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-300/80">
            {eyebrow}
          </p>
        )}
        <h2 className="text-lg font-semibold text-white sm:text-xl">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function Badge({
  children,
  className = '',
  tone = 'default',
}: {
  children: ReactNode;
  className?: string;
  tone?: 'default' | 'violet' | 'gold' | 'mint' | 'rose' | 'electric';
}) {
  const tones: Record<string, string> = {
    default: 'border-white/10 bg-white/[0.04] text-ink-200',
    violet: 'border-violet-400/25 bg-violet-400/10 text-violet-300',
    gold: 'border-gold-400/25 bg-gold-400/10 text-gold-300',
    mint: 'border-mint-400/25 bg-mint-400/10 text-mint-400',
    rose: 'border-rose-400/25 bg-rose-400/10 text-rose-400',
    electric: 'border-electric-400/25 bg-electric-400/10 text-electric-300',
  };
  return (
    <span
           className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  className = '',
  tone = 'violet',
  height = 'h-2',
}: {
  value: number;
  className?: string;
  tone?: 'violet' | 'gold' | 'mint' | 'electric' | 'rose';
  height?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  const tones: Record<string, string> = {
    violet: 'from-violet-500 to-electric-400',
    gold: 'from-gold-400 to-gold-300',
    mint: 'from-mint-400 to-emerald-300',
    electric: 'from-electric-500 to-electric-300',
    rose: 'from-rose-400 to-rose-300',
  };
  return (
    <div
      className={`w-full overflow-hidden rounded-full bg-white/[0.06] ${height} ${className}`}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full bg-gradient-to-r transition-[width] duration-700 ease-out ${tones[tone]}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Forms
 * ------------------------------------------------------------------ */

const fieldBase =
  'w-full rounded-xl border border-white/10 bg-ink-900/80 px-4 text-ink-100 placeholder:text-ink-500 transition-colors focus:border-violet-400/60 focus:outline-none focus:ring-2 focus:ring-violet-500/20';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ invalid, className = '', ...rest }, ref) {
    return (
      <input
        ref={ref}
        className={`${fieldBase} h-11 text-sm ${invalid ? 'border-rose-400/60' : ''} ${className}`}
        {...rest}
      />
    );
  }
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function Textarea({ invalid, className = '', ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      className={`${fieldBase} min-h-[88px] py-3 text-sm ${invalid ? 'border-rose-400/60' : ''} ${className}`}
      {...rest}
    />
  );
});

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }
>(function Select({ invalid, className = '', children, ...rest }, ref) {
  return (
    <select
      ref={ref}
      className={`${fieldBase} h-11 appearance-none text-sm ${
        invalid ? 'border-rose-400/60' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </select>
  );
});

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-xs font-medium uppercase tracking-wider text-ink-300">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-rose-400" role="alert">{error}</p>
      ) : hint ? (
        <p className="text-xs text-ink-400">{hint}</p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Feedback
 * ------------------------------------------------------------------ */

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <Loader2 className={`animate-spin text-violet-400 ${className}`} aria-label="Loading" />;
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

export function LoadingBlock({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-400">
      <Spinner className="h-7 w-7" />
      <p className="text-sm">{label}…</p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="card mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-10 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl border border-rose-400/30 bg-rose-400/10">
        <AlertTriangle className="h-6 w-6 text-rose-400" />
      </div>
      <p className="text-sm font-medium text-white">Something went wrong</p>
      <p className="max-w-xs text-sm text-ink-400">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-2xl">
        {icon}
      </div>
      <p className="font-display text-base font-semibold text-white">{title}</p>
      <p className="max-w-sm text-sm leading-relaxed text-ink-400">{body}</p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Modal
 * ------------------------------------------------------------------ */

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={`card relative z-10 max-h-[88vh] w-full overflow-y-auto border-white/10 bg-ink-850 shadow-2xl ${
              size === 'lg' ? 'sm:max-w-3xl' : size === 'sm' ? 'sm:max-w-sm' : 'sm:max-w-lg'
            } rounded-b-none sm:rounded-2xl`}
          >
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
              <h3 className="text-base font-semibold text-white">{title}</h3>
              <button
                onClick={onClose}
                aria-label="Close dialog"
                className="grid h-8 w-8 place-items-center rounded-lg text-ink-400 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-5 py-5">{children}</div>
            {footer && (
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.06] px-5 py-4">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

/* ------------------------------------------------------------------ *
 * Identity
 * ------------------------------------------------------------------ */

export function Avatar({
  emoji,
  size = 'md',
  className = '',
}: {
  emoji: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const sizes = {
    xs: 'h-6 w-6 text-xs',
    sm: 'h-8 w-8 text-base',
    md: 'h-10 w-10 text-xl',
    lg: 'h-14 w-14 text-3xl',
    xl: 'h-20 w-20 text-4xl',
  };
  return (
    <span
           className={`grid shrink-0 place-items-center rounded-2xl border border-white/10 bg-gradient-to-br from-ink-700 to-ink-900 ${sizes[size]} ${className}`}
      aria-hidden="true"
    >
      {emoji || '🧮'}
    </span>
  );
}

export function RankBadge({
  rating,
  size = 'md',
  showRating = true,
  className = '',
}: {
  rating: number;
  size?: 'sm' | 'md' | 'lg';
  showRating?: boolean;
  className?: string;
}) {
  const tier = tierFor(rating);
  const sizes = {
    sm: 'px-2.5 py-0.5 text-[11px] gap-1.5',
    md: 'px-3 py-1 text-xs gap-2',
    lg: 'px-4 py-1.5 text-sm gap-2.5',
  };
  return (
    <span
           className={`inline-flex items-center rounded-full border font-semibold ${sizes[size]} ${className}`}
      style={{
        color: tier.color,
        borderColor: `${tier.color}55`,
        background: `${tier.color}14`,
        boxShadow: `0 0 18px -6px ${tier.glow}`,
      }}
      title={`${tier.label} · ${num(rating)} rating`}
    >
      <RankCrest color={tier.color} size={size === 'sm' ? 12 : size === 'lg' ? 18 : 15} />
      {tier.label}
      {showRating && <span style={{ color: `${tier.color}aa` }}>· {num(rating)}</span>}
    </span>
  );
}

export function TierChip({ tier }: { tier: Tier }) {
  return (
    <span
      className="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold"
      style={{ color: tier.color, borderColor: `${tier.color}44`, background: `${tier.color}12` }}
    >
      {tier.label}
    </span>
  );
}

export function XPBar({
  xp,
  level,
  pct,
  compact = false,
}: {
  xp: number;
  level: number;
  pct: number;
  compact?: boolean;
}) {
  return (
    <div>
      {!compact && (
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-semibold text-violet-300">Level {level}</span>
          <span className="text-ink-400">{num(xp)} XP</span>
        </div>
      )}
      <ProgressBar value={pct * 100} height={compact ? 'h-1.5' : 'h-2'} />
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Toasts
 * ------------------------------------------------------------------ */

type ToastTone = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

let pushToast: ((message: string, tone?: ToastTone) => void) | null = null;

export function toast(message: string, tone: ToastTone = 'info') {
  pushToast?.(message, tone);
}

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    pushToast = (message, tone = 'info') => {
      const id = Date.now() + Math.random();
      setItems((prev) => [...prev, { id, message, tone }]);
      window.setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3600);
    };
    return () => {
      pushToast = null;
    };
  }, []);

  const tones: Record<ToastTone, string> = {
    success: 'border-mint-400/40 bg-ink-800/95 text-mint-400',
    error: 'border-rose-400/40 bg-ink-800/95 text-rose-400',
    info: 'border-electric-400/40 bg-ink-800/95 text-electric-300',
  };

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4 sm:bottom-6">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            className={`pointer-events-auto rounded-xl border px-4 py-2.5 text-sm font-medium shadow-2xl backdrop-blur ${tones[t.tone]}`}
            role="status"
          >
            {t.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body
  );
}
