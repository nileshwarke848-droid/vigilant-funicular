import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles, User } from 'lucide-react';
import { z } from 'zod';
import supabase from '../lib/supabase';
import { signInWithGoogle } from '../lib/googleAuth';
import { Button, Field, Input } from '../components/ui';
import { ApiError } from '../lib/api';

const credentials = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(72, 'Password is too long.'),
});

export default function Login() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<'login' | 'signup'>(params.get('mode') === 'signup' ? 'signup' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const parsed = credentials.safeParse({ email, password });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message || 'Check your details.');
      return;
    }
    setFieldError(null);
    setBusy(true);
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          options: { emailRedirectTo: `${window.location.origin}/login` },
        });
        if (error) throw error;
        if (data.session) {
          await queryClient.invalidateQueries();
          navigate('/dashboard');
        } else {
          setNotice('Account created. Check your inbox to confirm your email, then sign in.');
          setMode('login');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (error) throw error;
        await queryClient.invalidateQueries();
        navigate('/dashboard');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign in failed.';
      setError(
        /invalid login credentials/i.test(message)
          ? 'That email and password combination does not match an account.'
          : message.replace(/^Auth (Api )?Error:\s*/i, '')
      );
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    setError(null);
    setNotice(null);
    const parsed = z.string().trim().email().safeParse(email);
    if (!parsed.success) {
      setFieldError('Enter the email you signed up with first.');
      return;
    }
    setFieldError(null);
    setResetting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) throw error;
      setNotice('Password reset link sent. Check your inbox.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the reset email.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_0.85fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.06] bg-ink-900/60 p-10 lg:flex">
        <div className="grid-lines absolute inset-0" aria-hidden="true" />
        <div className="absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-violet-500/20 blur-3xl" aria-hidden="true" />
        <div className="absolute right-0 top-0 h-64 w-64 rounded-full bg-electric-500/15 blur-3xl" aria-hidden="true" />

        <Link to="/" className="relative flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-electric-500 text-xl font-bold text-white">
            ∑
          </span>
          <span className="font-display text-base font-bold text-white">
            MATH<span className="text-violet-300">ARENA</span>
          </span>
        </Link>

        <div className="relative">
          <h2 className="max-w-md font-display text-3xl font-bold leading-tight text-white">
            Every chapter conquered.
            <br />
            <span className="text-gradient">Every rival outscored.</span>
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-300">
            Twelve CBSE chapters, a real rating ladder and a question engine that never lets a lucky
            guess count as mastery.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-ink-300">
            {[
              'Server-graded answers — no browser-side scoring',
              'XP that cannot be farmed from trivial repeats',
              'Weekly leaderboards on Asia/Kolkata time',
            ].map((line) => (
              <li key={line} className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-mint-400" />
                {line}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-ink-500">
          Class 9 · CBSE Mathematics · Free forever
        </p>
      </div>

      <div className="flex items-center justify-center px-5 py-12 sm:px-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <Link
            to="/"
            className="mb-8 inline-flex items-center gap-1.5 text-xs font-medium text-ink-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to arena
          </Link>

          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-electric-500 text-lg font-bold text-white">
              ∑
            </span>
            <span className="font-display text-sm font-bold text-white">
              MATH<span className="text-violet-300">ARENA</span>
            </span>
          </div>

          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            {mode === 'signup' ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="mt-2 text-sm text-ink-400">
            {mode === 'signup'
              ? 'Pick a gamer tag later — you can change it any time from Settings.'
              : 'Sign in to keep your rating, streak and XP where you left them.'}
          </p>

          <div className="mt-6 grid grid-cols-2 rounded-xl border border-white/[0.07] bg-ink-900/60 p-1">
            {(['login', 'signup'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError(null);
                  setNotice(null);
                  setFieldError(null);
                }}
                className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                  mode === m ? 'bg-ink-700 text-white shadow' : 'text-ink-400 hover:text-ink-200'
                }`}
                aria-pressed={mode === m}
              >
                {m === 'login' ? 'Sign in' : 'Sign up'}
              </button>
            ))}
          </div>

          {error && (
            <p
              className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-400"
              role="alert"
            >
              {error}
            </p>
          )}
          {notice && (
            <p
              className="mt-4 rounded-xl border border-mint-400/30 bg-mint-400/10 px-4 py-3 text-sm text-mint-400"
              role="status"
            >
              {notice}
            </p>
          )}

          <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
            <Field label="Email" htmlFor="email" error={fieldError}>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@school.edu"
                  className="pl-10"
                  invalid={Boolean(fieldError)}
                  required
                />
              </div>
            </Field>

            <Field label="Password" htmlFor="password">
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                <Input
                  id="password"
                  type={show ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="pl-10 pr-11"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-ink-400 hover:bg-white/[0.06] hover:text-white"
                >
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>

            {mode === 'login' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={resetPassword}
                  disabled={resetting}
                  className="text-xs font-medium text-electric-300 transition-colors hover:text-electric-200 disabled:opacity-50"
                >
                  {resetting ? 'Sending…' : 'Forgot password?'}
                </button>
              </div>
            )}

            <Button type="submit" size="lg" loading={busy} className="w-full">
              {mode === 'signup' ? 'Create account' : 'Sign in'}
              {!busy && <ArrowRight className="h-4 w-4" />}
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-white/[0.07]" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-ink-500">or</span>
            <span className="h-px flex-1 bg-white/[0.07]" />
          </div>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            className="w-full"
            onClick={() => signInWithGoogle('Math Arena')}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09A6.6 6.6 0 0 1 5.5 12c0-.72.13-1.43.34-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.77.43 3.45 1.18 4.93l3.66-2.84z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Continue with Google
          </Button>

          <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-ink-500">
            <User className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Your real name, email and school are never shown to other players. Only your gamer tag
            and avatar are public.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
