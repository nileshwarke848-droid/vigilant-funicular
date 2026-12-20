import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Edit3,
  FileQuestion,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { PageHeader } from '../components/layout';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingBlock,
  Modal,
  SectionTitle,
  Select,
  Textarea,
  toast,
} from '../components/ui';
import { useAdminQuestionMutation, useCurriculum } from '../lib/hooks';
import { get, patch } from '../lib/api';
import { num } from '../lib/rank';

const questionSchema = z.object({
  chapter_id: z.coerce.number().int().positive('Pick a chapter.'),
  topic_id: z.coerce.number().int().positive('Pick a topic.'),
  difficulty: z.enum(['Easy', 'Medium', 'Hard', 'Expert']),
  qtype: z.enum(['single', 'multi', 'numerical', 'boolean']),
  marks: z.coerce.number().int().min(1).max(10),
  prompt: z.string().trim().min(8, 'Question text needs at least 8 characters.'),
  answer: z.string().trim().min(1, 'The correct answer is required.'),
  explanation: z.string().trim().min(10, 'Add a short explanation (10+ characters).'),
  mistake_tag: z.string().trim().max(80).optional().or(z.literal('')),
  tolerance: z.coerce.number().min(0).max(1).optional(),
});

interface AdminQuestion {
  id: number;
  chapter_id: number;
  topic_id: number;
  difficulty: string;
  qtype: string;
  marks: number;
  prompt: string;
  notation: string | null;
  options: { key: string; text: string }[] | null;
  answer: string;
  tolerance?: number;
  explanation: string | null;
  steps: string[] | null;
  mistake_tag: string | null;
  status: string;
  topics?: { title: string } | null;
  chapters?: { title: string } | null;
}

interface AdminStats {
  players: number;
  sessions: number;
  openReports: number;
  missions: number;
  questions: { total: number; published: number; draft: number; archived: number };
  recentPlayers: Array<{
    id: string;
    gamer_tag: string;
    avatar: string;
    rating: number;
    level: number;
    created_at: string;
    is_admin: boolean;
  }>;
  topPlayers: Array<{ gamer_tag: string; avatar: string; rating: number; level: number }>;
}

export default function AdminPage() {
  const qc = useQueryClient();
  const { data: curriculum } = useCurriculum();
  const stats = useQuery({
    queryKey: ['adminStats'],
    queryFn: () => get<{ stats: AdminStats }>('/api/admin'),
  });
  const questions = useQuery({
    queryKey: ['adminQuestions'],
    queryFn: () => get<{ questions: AdminQuestion[]; count: number }>('/api/questions?scope=review'),
  });
  const reports = useQuery({
    queryKey: ['adminReports'],
    queryFn: () => get<{ reports: Array<{ id: number; reason: string; detail: string; status: string; created_at: string; reporter: { gamer_tag: string } | null; target: { gamer_tag: string } | null }> }>(
      '/api/admin?scope=reports'
    ),
  });
  const mutation = useAdminQuestionMutation();

  const [editing, setEditing] = useState<Partial<AdminQuestion> | null>(null);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const chapters = curriculum?.chapters || [];
  const topics = useMemo(
    () => chapters.find((c) => c.id === Number(editing?.chapter_id))?.topics || [],
    [chapters, editing?.chapter_id]
  );

  const openCreate = () => {
    setEditing({
      chapter_id: chapters[0]?.id,
      topic_id: chapters[0]?.topics?.[0]?.id,
      difficulty: 'Medium',
      qtype: 'single',
      marks: 4,
      prompt: '',
      answer: '',
      explanation: '',
      mistake_tag: '',
      tolerance: 0.001,
      options: [
        { key: 'A', text: '' },
        { key: 'B', text: '' },
        { key: 'C', text: '' },
        { key: 'D', text: '' },
      ],
      status: 'draft',
    });
    setCreating(true);
    setFormError(null);
  };

  const openEdit = (q: AdminQuestion) => {
    setEditing(q);
    setCreating(false);
    setFormError(null);
  };

  const save = () => {
    if (!editing) return;
    const parsed = questionSchema.safeParse({
      chapter_id: editing.chapter_id,
      topic_id: editing.topic_id,
      difficulty: editing.difficulty,
      qtype: editing.qtype,
      marks: editing.marks,
      prompt: editing.prompt,
      answer: editing.answer,
      explanation: editing.explanation,
      mistake_tag: editing.mistake_tag,
      tolerance: editing.tolerance,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Check the form.');
      return;
    }
    if (parsed.data.qtype === 'single' || parsed.data.qtype === 'multi') {
      const opts = (editing.options || []).filter((o) => o.text.trim());
      if (opts.length < 2) {
        setFormError('Provide at least two non-empty options.');
        return;
      }
      const valid = parsed.data.qtype === 'multi' ? parsed.data.answer.split(',').every((a) => opts.some((o) => o.key === a.trim())) : opts.some((o) => o.key === parsed.data.answer);
      if (!valid) {
        setFormError('The correct answer must match one of the option keys.');
        return;
      }
    }
    setFormError(null);
    mutation.mutate(
      {
        method: creating ? 'POST' : 'PUT',
        body: {
          ...parsed.data,
          id: editing.id,
          options: editing.options,
          status: editing.status || 'draft',
        },
      },
      {
        onSuccess: () => {
          toast(creating ? 'Question created' : 'Question updated', 'success');
          setEditing(null);
          setCreating(false);
        },
        onError: (e: Error) => setFormError(e.message),
      }
    );
  };

  if (stats.isLoading && questions.isLoading) return <LoadingBlock label="Opening the admin console" />;
  if (stats.isError) {
    return <ErrorState message={stats.error?.message || 'Admin access denied.'} />;
  }

  const s = stats.data?.stats;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Staff only"
        title="Admin console"
        description="Curriculum and question lifecycle, platform statistics and moderation queue. Every action here is checked against profiles.is_admin on the server."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Players', value: num(s?.players), icon: Users, tone: 'text-violet-300' },
          { label: 'Sessions', value: num(s?.sessions), icon: BarChart3, tone: 'text-electric-300' },
          { label: 'Published Qs', value: num(s?.questions.published), icon: FileQuestion, tone: 'text-gold-300' },
          { label: 'Open reports', value: num(s?.openReports), icon: AlertTriangle, tone: 'text-rose-400' },
        ].map((c) => (
          <Card key={c.label} className="p-4">
            <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-500">
              <c.icon className={`h-3.5 w-3.5 ${c.tone}`} />
              {c.label}
            </div>
            <p className="font-display text-2xl font-bold text-white">{c.value}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card className="p-5">
            <SectionTitle
              eyebrow="Content"
              title="Question bank"
              action={
                <Button size="sm" onClick={openCreate} icon={<Plus className="h-3.5 w-3.5" />}>
                  New question
                </Button>
              }
            />
            {questions.isLoading ? (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="skeleton h-16" />
                ))}
              </div>
            ) : questions.isError ? (
              <ErrorState message={questions.error?.message || 'Could not load questions.'} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[10px] uppercase tracking-wider text-ink-500">
                      <th className="py-2 pr-3 font-semibold">Question</th>
                      <th className="px-3 py-2 font-semibold">Chapter</th>
                      <th className="px-3 py-2 font-semibold">Level</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="py-2 pl-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {questions.data?.questions.map((q) => (
                      <tr key={q.id} className="border-b border-white/[0.04]">
                        <td className="py-2.5 pr-3">
                          <p className="max-w-[280px] truncate text-xs text-ink-100">{q.prompt}</p>
                          <p className="text-[10px] text-ink-500">
                            #{q.id} · {q.qtype} · {q.marks} marks
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-ink-300">{q.chapters?.title}</td>
                        <td className="px-3 py-2.5">
                          <Badge tone={q.difficulty === 'Expert' ? 'rose' : q.difficulty === 'Hard' ? 'gold' : 'electric'}>
                            {q.difficulty}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge tone={q.status === 'published' ? 'mint' : 'default'}>{q.status}</Badge>
                        </td>
                        <td className="py-2.5 pl-3">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEdit(q)}
                              aria-label="Edit question"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                mutation.mutate(
                                  {
                                    method: 'PUT',
                                    body: {
                                      id: q.id,
                                      status: q.status === 'published' ? 'archived' : 'published',
                                    },
                                  },
                                  { onSuccess: () => toast('Status updated', 'success') }
                                )
                              }
                              aria-label="Toggle publish status"
                            >
                              {q.status === 'published' ? (
                                <XCircle className="h-3.5 w-3.5 text-ink-400" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5 text-mint-400" />
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                if (!window.confirm('Delete this question permanently?')) return;
                                mutation.mutate(
                                  { method: 'DELETE', body: { id: q.id } },
                                  { onSuccess: () => toast('Question deleted', 'info') }
                                );
                              }}
                              aria-label="Delete question"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <SectionTitle eyebrow="Moderation" title="Reports" />
            {reports.isLoading ? (
              <LoadingBlock label="Loading reports" />
            ) : !reports.data?.reports.length ? (
              <EmptyState
                icon={<ShieldCheck className="h-6 w-6 text-mint-400" />}
                title="Queue is clear"
                body="No player reports are waiting for review."
              />
            ) : (
              <ul className="space-y-2">
                {reports.data.reports.map((r) => (
                  <li key={r.id} className="rounded-xl border border-white/[0.06] bg-ink-900/50 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="rose">{r.reason}</Badge>
                      <span className="text-xs text-ink-300">
                        {r.reporter?.gamer_tag || 'unknown'} → {r.target?.gamer_tag || 'unknown'}
                      </span>
                      <Badge tone={r.status === 'open' ? 'rose' : 'mint'} className="ml-auto">
                        {r.status}
                      </Badge>
                    </div>
                    {r.detail && <p className="mt-1.5 text-xs text-ink-400">{r.detail}</p>}
                    <div className="mt-2 flex gap-2">
                      {['reviewed', 'dismissed', 'actioned'].map((st) => (
                        <Button
                          key={st}
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            patch('/api/admin', { reportId: r.id, status: st }).then(() => {
                              toast(`Report marked ${st}`, 'success');
                              void qc.invalidateQueries({ queryKey: ['adminReports'] });
                              void qc.invalidateQueries({ queryKey: ['adminStats'] });
                            })
                          }
                        >
                          {st}
                        </Button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <SectionTitle eyebrow="Players" title="Recent sign-ups" />
            <ul className="space-y-2">
              {stats.data?.stats.recentPlayers.map((p) => (
                <li key={p.id} className="flex items-center gap-2.5 rounded-lg border border-white/[0.05] px-3 py-2">
                  <span className="text-lg">{p.avatar}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">
                      {p.gamer_tag} {p.is_admin && <Badge tone="gold">admin</Badge>}
                    </p>
                    <p className="text-[10px] text-ink-500">Level {p.level}</p>
                  </div>
                  <span className="text-xs font-semibold text-ink-300">{num(p.rating)}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <SectionTitle eyebrow="Curriculum" title="Content coverage" />
            <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1 scrollbar-thin">
              {chapters.map((c) => (
                <li key={c.id} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-ink-200">
                    <BookOpen className="h-3 w-3 text-ink-500" /> {c.title}
                  </span>
                  <span className="text-ink-500">{c.topics?.length || 0} topics</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={creating ? 'Create question' : `Edit question #${editing?.id}`}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={save} loading={mutation.isPending} icon={<Save className="h-4 w-4" />}>
              {creating ? 'Create question' : 'Save changes'}
            </Button>
          </>
        }
      >
        {editing && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Chapter" htmlFor="q-chapter">
                <Select
                  id="q-chapter"
                  value={String(editing.chapter_id || '')}
                  onChange={(e) => {
                    const cid = Number(e.target.value);
                    const firstTopic = chapters.find((c) => c.id === cid)?.topics?.[0];
                    setEditing({ ...editing, chapter_id: cid, topic_id: firstTopic?.id });
                  }}
                >
                  {chapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Topic" htmlFor="q-topic">
                <Select
                  id="q-topic"
                  value={String(editing.topic_id || '')}
                  onChange={(e) => setEditing({ ...editing, topic_id: Number(e.target.value) })}
                >
                  {topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Difficulty" htmlFor="q-diff">
                <Select
                  id="q-diff"
                  value={editing.difficulty}
                  onChange={(e) => setEditing({ ...editing, difficulty: e.target.value })}
                >
                  {['Easy', 'Medium', 'Hard', 'Expert'].map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Type" htmlFor="q-type">
                <Select
                  id="q-type"
                  value={editing.qtype}
                  onChange={(e) =>
                  setEditing({ ...editing, qtype: e.target.value, answer: '' })}
                >
                  {['single', 'multi', 'numerical', 'boolean'].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Marks" htmlFor="q-marks">
                <Input
                  id="q-marks"
                  type="number"
                  min={1}
                  max={10}
                  value={String(editing.marks ?? 4)}
                  onChange={(e) => setEditing({ ...editing, marks: Number(e.target.value) })}
                />
              </Field>
            </div>

            <Field label="Question text" htmlFor="q-prompt">
              <Textarea
                id="q-prompt"
                value={editing.prompt || ''}
                onChange={(e) => setEditing({ ...editing, prompt: e.target.value })}
                placeholder="e.g. Find the value of k if x = 2 is a zero of p(x) = x² − kx + 4."
              />
            </Field>

            {(editing.qtype === 'single' || editing.qtype === 'multi') && (
              <div>
                <p className="mb-1.5 text-xs font-medium uppercase tracking-wider text-ink-300">Options</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(editing.options || []).map((o, i) => (
                    <div key={o.key} className="flex items-center gap-2">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-ink-900/70 text-xs font-bold text-ink-300">
                        {o.key}
                      </span>
                      <Input
                        value={o.text}
                        onChange={(e) => {
                          const next = [...(editing.options || [])];
                          next[i] = { ...o, text: e.target.value };
                          setEditing({ ...editing, options: next });
                        }}
                        placeholder={`Option ${o.key}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Correct answer"
                htmlFor="q-answer"
                hint={
                  editing.qtype === 'multi'
                    ? 'Comma-separated keys, e.g. A,C'
                    : editing.qtype === 'numerical'
                      ? 'A number, e.g. 42 or 12.5'
                      : editing.qtype === 'boolean'
                        ? 'A = true, B = false'
                        : 'The option key, e.g. B'
                }
              >
                <Input
                  id="q-answer"
                  value={editing.answer || ''}
                  onChange={(e) => setEditing({ ...editing, answer: e.target.value })}
                />
              </Field>
              <Field label="Common mistake tag (optional)" htmlFor="q-mistake">
                <Input
                  id="q-mistake"
                  value={editing.mistake_tag || ''}
                  onChange={(e) => setEditing({ ...editing, mistake_tag: e.target.value })}
                />
              </Field>
            </div>

            <Field label="Explanation" htmlFor="q-explanation">
              <Textarea
                id="q-explanation"
                value={editing.explanation || ''}
                onChange={(e) => setEditing({ ...editing, explanation: e.target.value })}
              />
            </Field>

            <Field label="Lifecycle status" htmlFor="q-status">
              <Select
                id="q-status"
                value={editing.status || 'draft'}
                onChange={(e) => setEditing({ ...editing, status: e.target.value })}
              >
                {['draft', 'published', 'archived'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>

            {formError && (
              <p className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-400" role="alert">
                {formError}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
