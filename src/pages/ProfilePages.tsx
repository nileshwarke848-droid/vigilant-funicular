import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import {
  Check,
  ChevronLeft,
  Lock,
  Save,
  Shield,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { PageHeader } from '../components/layout';
import {
  Avatar,
  Badge,
  XPBar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingBlock,
  ProgressBar,
  RankBadge,
  SectionTitle,
  Select,
  Textarea,
  toast,
} from '../components/ui';
import { useMe, useProfile, useUpdateProfile } from '../lib/hooks';
import { useAuth } from '../contexts/AuthContext';
import { num } from '../lib/rank';

const AVATARS = ['🧮', '📐', '🚀', '🦊', '⚡', '🧠', '🎯', '🦁', '🐯', '🦉', '🐉', '🐺', '🌟', '🏆', '🤖', '🐼'];

export function ProfilePage() {
  const { tag } = useParams<{ tag: string }>();
  const { data, isLoading, isError } = useProfile(tag || '');

  if (isLoading) return <LoadingBlock label="Loading profile" />;
  if (isError) {
    return (
      <EmptyState
        icon="🔍"
        title="Player not found"
        body="No public profile uses that gamer tag."
        action={<Link to="/leaderboard"><Button>Browse leaderboards</Button></Link>}
      />
    );
  }

  const p = data?.profile;
  if (!p) return null;

  return (
    <div className="animate-fade-up">
      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-violet-500/15 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <Avatar emoji={p.avatar} size="xl" className="text-5xl" />
          <div className="flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-400">Player profile</p>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">{p.gamer_tag}</h1>
            {p.bio && <p className="mt-1.5 max-w-lg text-sm text-ink-300">{p.bio}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <RankBadge rating={p.rating} />
              <Badge tone="violet">Level {p.level}</Badge>
              <Badge>{num(p.xp)} XP</Badge>
            </div>
          </div>
        </div>

        <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: 'Rating', value: num(p.rating), icon: Trophy },
            { label: 'Accuracy', value: `${p.accuracy ?? 0}%`, icon: Target },
            { label: 'Questions', value: num(p.attempts), icon: Zap },
            { label: 'Correct', value: num(p.correct_answers), icon: Check },
            { label: `Recent accuracy · ${data?.recentSampleSize ?? 0}`, value: data?.recentAccuracy == null ? '—' : `${data.recentAccuracy}%`, icon: Target },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-white/[0.06] bg-ink-900/60 p-3">
              <s.icon className="mb-1 h-4 w-4 text-violet-300" />
              <p className="font-display text-lg font-bold text-white">{s.value}</p>
              <p className="text-[10px] uppercase tracking-wider text-ink-500">{s.label}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <SectionTitle eyebrow="Mathematical intelligence" title="Chapter proficiency" />
          {!data?.chapterMastery.length ? (
            <p className="text-sm text-ink-400">Complete practice to build a chapter-by-chapter skill profile.</p>
          ) : (
            <ul className="space-y-3">
              {data.chapterMastery.map((area) => (
                <li key={area.chapterId}>
                  <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                    <span className="flex min-w-0 items-center gap-2 text-ink-200"><span aria-hidden="true">{area.icon}</span><span className="truncate">{area.title}</span></span>
                    <span className="shrink-0 font-semibold tabular-nums text-violet-200">{area.mastery}%</span>
                  </div>
                  <ProgressBar value={area.mastery} tone={area.mastery >= 75 ? 'mint' : area.mastery < 40 ? 'rose' : 'violet'} height="h-1.5" />
                  <p className="mt-1 text-[10px] text-ink-500">Evidence from {area.attempts} answers across {area.topics} topic{area.topics === 1 ? '' : 's'}</p>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 border-t border-white/[.06] pt-3 text-[10px] leading-relaxed text-ink-500">Mastery accounts for sample size, so a few lucky answers do not immediately look like expertise.</p>
        </Card>

        <Card className="p-5">
          <SectionTitle eyebrow="Next training targets" title="Topics to strengthen" />
          {!data?.weakestTopics.length ? (
            <p className="text-sm text-ink-400">Answer questions in more topics to reveal where focused practice can help.</p>
          ) : (
            <ul className="space-y-3">
              {data.weakestTopics.map((topic) => (
                <li key={topic.title}>
                  <div className="mb-1 flex items-center justify-between gap-3 text-xs"><span className="truncate text-ink-200">{topic.title}</span><span className="shrink-0 font-semibold tabular-nums text-gold-300">{topic.mastery}%</span></div>
                  <ProgressBar value={topic.mastery} tone="gold" height="h-1.5" />
                  <p className="mt-1 text-[10px] text-ink-500">Based on {topic.attempts} attempts</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <SectionTitle eyebrow="Mastery" title="Strongest topics" />
          {data?.topTopics.length === 0 ? (
            <p className="text-sm text-ink-400">No topic mastery recorded yet.</p>
          ) : (
            <ul className="space-y-3">
              {data?.topTopics.map((t) => (
                <li key={t.title}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-ink-200">{t.title}</span>
                    <span className="font-semibold text-mint-400">{Math.round(t.mastery)}%</span>
                  </div>
                  <ProgressBar value={t.mastery} tone="mint" height="h-1.5" />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <SectionTitle eyebrow="Trophies" title="Achievements" />
          {data?.achievements.length === 0 ? (
            <p className="text-sm text-ink-400">No badges earned yet.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {data?.achievements.map((a) => (
                <li key={a.name} className="flex items-center gap-2 rounded-xl border border-gold-400/15 bg-gold-400/[0.05] p-2.5">
                  <span className="text-lg">{a.icon}</span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-gold-200">{a.name}</p>
                    <p className="truncate text-[10px] text-ink-500">{a.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-ink-500">
        <Lock className="h-3 w-3" /> Real names, emails, phone numbers and schools are never public.
      </p>
    </div>
  );
}

const settingsSchema = z.object({
  gamer_tag: z
    .string()
    .trim()
    .min(3, 'Gamer tag needs at least 3 characters.')
    .max(18, 'Gamer tag is limited to 18 characters.')
    .regex(/^[a-z0-9_]+$/, 'Use lowercase letters, numbers and underscores.'),
  bio: z.string().trim().max(160, 'Bio is limited to 160 characters.'),
});

export function SettingsPage() {
  const { data: me, isLoading, isError, error, refetch } = useMe();
  const qc = useQueryClient();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const update = useUpdateProfile();
  const profile = me?.profile;

  const [tag, setTag] = useState(profile?.gamer_tag || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [avatar, setAvatar] = useState(profile?.avatar || '🧮');
  const [schoolClass, setSchoolClass] = useState(String(profile?.school_class || 9));
  const [fieldError, setFieldError] = useState<string | null>(null);

  if (isLoading) return <LoadingBlock label="Loading settings" />;
  if (isError) return <ErrorState message={error?.message || 'Could not load your profile.'} onRetry={() => refetch()} />;
  if (!profile) return null;

  const save = () => {
    const parsed = settingsSchema.safeParse({ gamer_tag: tag, bio });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message || 'Check your details.');
      return;
    }
    setFieldError(null);
    update.mutate(
      {
        gamer_tag: parsed.data.gamer_tag,
        bio: parsed.data.bio,
        avatar,
        school_class: Number(schoolClass),
      },
      {
        onSuccess: () => {
          toast('Profile saved', 'success');
          void qc.invalidateQueries({ queryKey: ['me'] });
        },
        onError: (e: Error) => setFieldError(e.message),
      }
    );
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Account"
        title="Profile settings"
        description="You control exactly what other players see. Only your gamer tag, avatar, bio and class are public."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="p-6 sm:p-8">
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-300">Avatar</p>
              <div className="flex flex-wrap gap-2">
                {AVATARS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setAvatar(a)}
                    aria-pressed={avatar === a}
                    aria-label={`Avatar ${a}`}
                    className={`grid h-11 w-11 place-items-center rounded-xl border text-xl transition-all ${
                      avatar === a
                        ? 'border-violet-400 bg-violet-400/15'
                        : 'border-white/[0.08] bg-ink-900/60 hover:border-white/20'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>

            <Field label="Gamer tag" htmlFor="set-tag" error={fieldError} hint="The only name other players ever see.">
              <Input id="set-tag" value={tag} onChange={(e) => setTag(e.target.value.toLowerCase())} invalid={Boolean(fieldError)} />
            </Field>

            <Field label="Bio" htmlFor="set-bio" hint="Optional. Never include your real name, school or phone number.">
              <Textarea
                id="set-bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={160}
                placeholder="Tell other players how you train…"
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Class" htmlFor="set-class">
                <Select id="set-class" value={schoolClass} onChange={(e) => setSchoolClass(e.target.value)}>
                  {[6, 7, 8, 9, 10, 11, 12].map((n) => (
                    <option key={n} value={n}>
                      Class {n}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="flex items-end">
                <div className="w-full rounded-xl border border-white/[0.06] bg-ink-900/50 px-3 py-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-ink-500">Account created</p>
                  <p className="text-xs font-medium text-ink-200">
                    {new Date(profile.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                </div>
              </div>
            </div>

            {fieldError && (
              <p className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-400" role="alert">
                {fieldError}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <Button onClick={save} loading={update.isPending} icon={<Save className="h-4 w-4" />}>
                Save changes
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  await signOut();
                  navigate('/login');
                }}
              >
                Sign out
              </Button>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="mb-3 flex items-center gap-3">
              <Avatar emoji={avatar} size="lg" />
              <div>
                <p className="text-sm font-semibold text-white">{tag || 'your_tag'}</p>
                <RankBadge rating={profile.rating} size="sm" />
              </div>
            </div>
            <XPBar
              xp={profile.xp}
              level={profile.levelProgress?.level ?? profile.level}
              pct={profile.levelProgress?.pct ?? 0}
            />
            <p className="mt-3 text-[11px] leading-relaxed text-ink-500">
              XP, rating and level are computed by the server. They cannot be edited from the browser.
            </p>
          </Card>

          <Card className="p-5">
            <SectionTitle eyebrow="Progress" title="Mastery overview" className="mb-3" />
            <div className="space-y-2 text-xs">
              {[
                ['Attempts', num(profile.attempts)],
                ['Correct', num(profile.correct_answers)],
                ['Accuracy', `${profile.accuracy ?? 0}%`],
                ['Division', profile.tier?.label || '—'],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between">
                  <span className="text-ink-400">{k}</span>
                  <span className="font-semibold text-ink-100">{v}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="border-electric-400/20 bg-electric-400/[0.04] p-5">
            <div className="mb-1.5 flex items-center gap-2">
              <Shield className="h-4 w-4 text-electric-300" />
              <h2 className="text-sm font-semibold text-white">Privacy defaults</h2>
            </div>
            <p className="text-xs leading-relaxed text-ink-400">
              Your email, real name and school are never exposed. Admins can see gamer tags only, and
                           reports are visible to moderators alone.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
