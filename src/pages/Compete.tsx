import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Copy,
  Gamepad2,
  Hash,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { PageHeader } from '../components/layout';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  RankBadge,
  Select,
  toast,
} from '../components/ui';
import { useCurriculum, useMatches, useMe, useSessions } from '../lib/hooks';
import { get, post } from '../lib/api';
import { num, tierFor, timeAgo } from '../lib/rank';
import type { Match } from '../lib/types';

/* ------------------------------------------------------------------ *
 * Ranked Solo
 * ------------------------------------------------------------------ */

export function RankedPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const profile = me?.profile;
  const tier = profile ? tierFor(profile.rating) : null;

  const start = async () => {
    setStarting(true);
    setError(null);
    try {
      const res = await post<{ match: Match; questions: unknown[] }>('/api/matches', {
        mode: 'ranked',
        config: { count: 10 },
      });
      void qc.invalidateQueries({ queryKey: ['matches'] });
      navigate(`/play/ranked/${res.match.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start a ranked match.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Ranked Solo"
        title="Climb the ladder"
        description="Ten balanced questions drawn from every chapter. Your rating moves on accuracy and difficulty — never on how fast you click."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="relative overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-gold-400/15 blur-3xl" aria-hidden="true" />
          <div className="relative">
            <div className="mb-6 flex flex-wrap items-center gap-4">
              {profile && <RankBadge rating={profile.rating} size="lg" />}
              <Badge tone="gold">Season live</Badge>
            </div>
            <h2 className="font-display text-2xl font-bold text-white">How rating works</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-400">
              Math Arena uses a modified Elo model. Your expected score is computed against a virtual
              opponent whose strength is set by the difficulty mix of your set, then the difference is
              scaled by a K-factor of 32 and clamped to ±40. Accuracy carries 75% of the weight and
              difficulty 25%, so guessing quickly is never rewarded.
            </p>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {[
                ['10 questions', 'Balanced across Easy, Medium, Hard and Expert.'],
                ['8 minute clock', 'Unanswered questions count as wrong.'],
                ['±40 max swing', 'Losses are capped so a bad day cannot erase a season.'],
                ['No disconnect penalty', 'Leaving early simply records the answers submitted.'],
              ].map(([title, body]) => (
                <li key={title} className="rounded-xl border border-white/[0.06] bg-ink-900/50 p-3.5">
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-400">{body}</p>
                </li>
              ))}
            </ul>

            {error && (
              <p className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-400" role="alert">
                {error}
              </p>
            )}

            <Button size="lg" className="mt-6" loading={starting} onClick={() => void start()} icon={<Swords className="h-4 w-4" />}>
              Find a ranked match
            </Button>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">Division ladder</h2>
            <ol className="space-y-1.5">
              {[
                ['Bronze', 0],
                ['Silver', 1200],
                ['Gold', 1600],
                ['Platinum', 2000],
                ['Diamond', 2400],
                ['Master', 2800],
                ['Grandmaster', 3200],
                ['Math Legend', 3600],
              ].map(([name, min]) => {
                const t = tierFor(Number(min) + 10);
                const active = tier?.name === name;
                return (
                  <li
                    key={name}
                    className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-xs ${
                      active ? 'border border-white/10 bg-white/[0.05]' : ''
                    }`}
                  >
                    <span className="font-medium" style={{ color: t.color }}>
                      {name}
                    </span>
                    <span className="text-ink-500">{num(Number(min))}+</span>
                  </li>
                );
              })}
            </ol>
          </Card>
          <Card className="border-violet-400/20 bg-violet-400/[0.05] p-5">
            <div className="mb-1.5 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-gold-300" />
              <h2 className="text-sm font-semibold text-white">Grandmaster & Legend</h2>
            </div>
            <p className="text-xs leading-relaxed text-ink-400">
              Grandmaster is reserved for the top 100 rated players and Math Legend for the top 10.
              Your tier reflects your rating; the crown reflects your position.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Survival
 * ------------------------------------------------------------------ */

export function SurvivalPage() {
  const navigate = useNavigate();
  const { data: sessions } = useSessions();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runs = (sessions?.sessions || []).filter((s) => s.mode === 'survival');
  const best = runs.reduce((m, r) => Math.max(m, r.survival_stage || 0), 0);

  const start = async () => {
    setStarting(true);
    setError(null);
    try {
      const res = await post<{ session: { id: string }; empty?: boolean; message?: string }>(
        '/api/sessions',
        { mode: 'survival', count: 20 }
      );
      if (res.empty) {
        setError(res.message || 'No questions available.');
        return;
      }
      navigate(`/play/survival/${res.session.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start the run.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Survival"
        title="One strike. That is all you get."
        description="Twenty questions of escalating difficulty. Every correct answer raises the stakes; a single mistake ends the run instantly."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="relative overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-rose-400/15 blur-3xl" aria-hidden="true" />
          <div className="relative">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-rose-400/25 bg-rose-400/10 px-3 py-1 text-xs font-semibold text-rose-400">
              <Skull className="h-3.5 w-3.5" /> Sudden death
            </div>
            <h2 className="font-display text-2xl font-bold text-white">How far can you go?</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-400">
              Stages 1–4 are Easy, 5–7 Medium, 8–10 Hard and 11–20 Expert. Correct answers earn full
              XP and count towards your best-stage record. There is no rating penalty for a failed run.
            </p>

            <div className="mt-5 grid grid-cols-3 gap-3">
              {[
                ['Best stage', String(best)],
                ['Runs played', String(runs.length)],
                ['Stage XP', '8–40'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-white/[0.06] bg-ink-900/60 p-3 text-center">
                  <p className="font-display text-xl font-bold text-white">{v}</p>
                  <p className="text-[10px] uppercase tracking-wider text-ink-500">{k}</p>
                </div>
              ))}
            </div>

            {error && (
              <p className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-400" role="alert">
                {error}
              </p>
            )}

            <Button
              size="lg"
              className="mt-6"
              loading={starting}
              onClick={() => void start()}
              icon={<Shield className="h-4 w-4" />}
            >
              Enter the gauntlet
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold text-white">Recent runs</h2>
          {runs.length === 0 ? (
            <p className="text-xs leading-relaxed text-ink-400">No runs yet. Your stage history will appear here.</p>
          ) : (
            <ul className="space-y-2">
              {runs.slice(0, 6).map((r) => (
                <li key={r.id} className="flex items-center justify-between rounded-lg border border-white/[0.05] px-3 py-2">
                  <span className="text-xs text-ink-300">{timeAgo(r.started_at)}</span>
                  <span className="text-xs font-semibold text-rose-400">Stage {r.survival_stage}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Private rooms
 * ------------------------------------------------------------------ */

export function RoomsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data } = useCurriculum();
  const { data: matches } = useMatches();
  const [chapterId, setChapterId] = useState('');
  const [difficulty, setDifficulty] = useState('mixed');
  const [count, setCount] = useState(8);
  const [joinCode, setJoinCode] = useState('');
  const [room, setRoom] = useState<{ code: string; matchId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chapters = data?.chapters || [];

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await post<{ match: Match; questions: unknown[] }>('/api/matches', {
        mode: 'room',
        config: {
          chapterId: chapterId ? Number(chapterId) : null,
          difficulty,
          count,
        },
      });
      setRoom({ code: res.match.room_code || '', matchId: res.match.id });
      void qc.invalidateQueries({ queryKey: ['matches'] });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the room.');
    } finally {
      setBusy(false);
    }
  };

  const join = async () => {
    if (!joinCode.trim()) {
      setError('Enter the six-character room code.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await post<{ match: Match; joined: boolean }>('/api/matches', {
        action: 'join',
        code: joinCode.trim().toUpperCase(),
      });
      void qc.invalidateQueries({ queryKey: ['matches'] });
      navigate(`/play/room/${res.match.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not join that room.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      toast('Room code copied', 'success');
    } catch {
      toast('Copy failed — select the code manually', 'error');
    }
  };

  const myRooms = (matches?.matches || []).filter((m) => m.mode === 'room');

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Private rooms"
        title="Your rules, your rivals"
        description="Configure the chapter, difficulty and length, then share a six-character code with your squad."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-white">
            <Gamepad2 className="h-4 w-4 text-mint-400" /> Create a room
          </h2>
          <div className="space-y-4">
            <Field label="Chapter" htmlFor="room-chapter">
              <Select id="room-chapter" value={chapterId} onChange={(e) => setChapterId(e.target.value)}>
                <option value="">All chapters</option>
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.title}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Difficulty" htmlFor="room-diff">
                <Select id="room-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                  {['mixed', 'Easy', 'Medium', 'Hard', 'Expert'].map((d) => (
                    <option key={d} value={d}>
                      {d === 'mixed' ? 'Mixed' : d}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Questions" htmlFor="room-count">
                <Select id="room-count" value={count} onChange={(e) => setCount(Number(e.target.value))}>
                  {[5, 8, 10, 15].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            {error && (
              <p className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-400" role="alert">
                {error}
              </p>
            )}
            <Button className="w-full" loading={busy} onClick={() => void create()} icon={<Hash className="h-4 w-4" />}>
              Generate room code
            </Button>
          </div>

          {room && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-5 rounded-2xl border border-mint-400/25 bg-mint-400/[0.06] p-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-mint-400">Room ready</p>
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="font-display text-2xl font-bold tracking-[0.25em] text-white">
                  {room.code}
                </span>
                <Button size="sm" variant="secondary" onClick={() => void copy()} icon={<Copy className="h-3.5 w-3.5" />}>
                  Copy
                </Button>
              </div>
              <Button
                className="mt-3 w-full"
                onClick={() => navigate(`/play/room/${room.matchId}`)}
                icon={<ArrowRight className="h-4 w-4" />}
              >
                Start playing
              </Button>
            </motion.div>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-6">
            <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-white">
              <Users className="h-4 w-4 text-electric-300" /> Join a room
            </h2>
            <Field label="Room code" htmlFor="join-code">
              <Input
                id="join-code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. K7MQ2X"
                maxLength={6}
                className="font-display text-lg tracking-[0.3em] uppercase"
              />
            </Field>
            <Button className="mt-4 w-full" loading={busy} onClick={() => void join()}>
              Join room
            </Button>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">Your rooms</h2>
            {myRooms.length === 0 ? (
              <p className="text-xs leading-relaxed text-ink-400">
                Rooms you create or join will be listed here with their live status.
              </p>
            ) : (
              <ul className="space-y-2">
                {myRooms.slice(0, 6).map((m) => (
                  <li key={m.id} className="flex items-center gap-2 rounded-lg border border-white/[0.05] px-3 py-2">
                    <Hash className="h-3.5 w-3.5 text-ink-500" />
                    <span className="font-display text-xs tracking-[0.2em] text-ink-200">
                      {m.room_code}
                    </span>
                    <Badge tone={m.status === 'completed' ? 'default' : 'mint'} className="ml-auto">
                      {m.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
