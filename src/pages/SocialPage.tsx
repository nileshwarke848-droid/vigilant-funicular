import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Flag,
  MessageSquarePlus,
  Search,
  ShieldOff,
  Swords,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { z } from 'zod';
import { PageHeader } from '../components/layout';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingBlock,
  Modal,
  RankBadge,
  SectionTitle,
  Select,
  Textarea,
  toast,
} from '../components/ui';
import { useSocial, useSocialAction } from '../lib/hooks';
import { post } from '../lib/api';
import { useNavigate } from 'react-router-dom';
import type { Match } from '../lib/types';

const tagSchema = z
  .string()
  .trim()
  .min(3, 'Gamer tags are at least 3 characters.')
  .max(18, 'Gamer tags are at most 18 characters.')
  .regex(/^[a-z0-9_]+$/i, 'Use letters, numbers and underscores only.');

export default function SocialPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useSocial();
  const action = useSocialAction();
  const [tag, setTag] = useState('');
  const [tagError, setTagError] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{ tag: string; label: string } | null>(null);
  const [reportReason, setReportReason] = useState('Inappropriate behaviour');
  const [reportDetail, setReportDetail] = useState('');
  const [duelling, setDuelling] = useState<string | null>(null);

  if (isLoading) return <LoadingBlock label="Loading your squad" />;
  if (isError) return <ErrorState message={error?.message || 'Could not load friends.'} onRetry={() => refetch()} />;

  const sendRequest = () => {
    const parsed = tagSchema.safeParse(tag);
    if (!parsed.success) {
      setTagError(parsed.error.issues[0]?.message || 'Check that gamer tag.');
      return;
    }
    setTagError(null);
    action.mutate(
      { action: 'request', tag: parsed.data },
      {
        onSuccess: () => {
          toast('Friend request sent', 'success');
          setTag('');
        },
        onError: (e: Error) => setTagError(e.message),
      }
    );
  };

  const startDuel = async (friendId: string) => {
    setDuelling(friendId);
    try {
      await post<{ match: Match; opponent: { id: string } }>('/api/matches', {
        mode: 'duel',
        opponentId: friendId,
        config: { count: 8 },
      });
      void qc.invalidateQueries({ queryKey: ['matches'] });
      void qc.invalidateQueries({ queryKey: ['social'] });
      toast('Challenge sent. You can start after your friend accepts.', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start the duel', 'error');
    } finally {
      setDuelling(null);
    }
  };

  const respondToDuel = async (matchId: string, accept: boolean) => {
    try {
      if (accept) {
        await post('/api/matches', { action: 'acceptDuel', matchId });
        void qc.invalidateQueries({ queryKey: ['social'] });
        void qc.invalidateQueries({ queryKey: ['matches'] });
        navigate(`/play/duel/${matchId}`);
      } else {
        await post('/api/matches', { action: 'rejectDuel', matchId });
        void qc.invalidateQueries({ queryKey: ['social'] });
        toast('Duel declined', 'info');
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not update that challenge.', 'error');
    }
  };

  const openReport = (p: { gamer_tag: string }) =>
    setReportTarget({ tag: p.gamer_tag, label: p.gamer_tag });

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Squad"
        title="Friends & duels"
        description="Add classmates by gamer tag, then challenge them to the same question set. Only gamer tags and avatars are ever visible."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <SectionTitle eyebrow="Your friends" title="Squad list" />
            {data?.friends.length === 0 ? (
              <EmptyState
                icon={<Users className="h-7 w-7 text-violet-300" />}
                title="No friends yet"
                body="Search a classmate by gamer tag and send a request. Once they accept you can duel, compare ratings and share standings."
              />
            ) : (
              <ul className="space-y-2">
                {data?.friends.map((f) => (
                  <li
                    key={f.friendshipId}
                    className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.06] bg-ink-900/50 p-3"
                  >
                    <Avatar emoji={f.user.avatar} size="md" />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/profile/${f.user.gamer_tag}`}
                        className="block truncate text-sm font-semibold text-white hover:text-violet-300"
                      >
                        {f.user.gamer_tag}
                      </Link>
                      <p className="text-[11px] text-ink-500">
                        Level {f.user.level} · {f.user.attempts} attempts
                      </p>
                    </div>
                    <RankBadge rating={f.user.rating} size="sm" />
                    <Button
                      size="sm"
                      loading={duelling === f.user.id}
                      onClick={() => void startDuel(f.user.id)}
                      icon={<Swords className="h-3.5 w-3.5" />}
                    >
                      Duel
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        action.mutate(
                          { action: 'remove', friendshipId: f.friendshipId },
                          { onSuccess: () => toast('Friend removed', 'info') }
                        )
                      }
                      aria-label={`Remove ${f.user.gamer_tag}`}
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openReport(f.user)}
                      aria-label={`Report ${f.user.gamer_tag}`}
                    >
                      <Flag className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {data && data.incoming.length > 0 && (
            <Card className="border-electric-400/20 bg-electric-400/[0.04] p-5">
              <SectionTitle eyebrow="Pending" title="Friend requests" />
              <ul className="space-y-2">
                {data.incoming.map((r) => (
                  <li key={r.friendshipId} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-ink-900/60 p-3">
                    <Avatar emoji={r.user.avatar} size="sm" />
                    <p className="flex-1 truncate text-sm font-semibold text-white">{r.user.gamer_tag}</p>
                    <Button
                      size="sm"
                      onClick={() =>
                        action.mutate(
                          { action: 'accept', friendshipId: r.friendshipId },
                          { onSuccess: () => toast('Friend added', 'success') }
                        )
                      }
                      icon={<UserCheck className="h-3.5 w-3.5" />}
                    >
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        action.mutate(
                          { action: 'reject', friendshipId: r.friendshipId },
                          { onSuccess: () => toast('Request declined', 'info') }
                        )
                      }
                    >
                      Decline
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {(data?.incomingDuels.length || data?.outgoingDuels.length) ? (
            <Card className="border-violet-400/20 p-5">
              <SectionTitle eyebrow="Arena invitations" title="Duel challenges" />
              {Boolean(data?.incomingDuels.length) && <ul className="space-y-2">{data?.incomingDuels.map((duel) => <li key={duel.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[.06] bg-ink-900/50 p-3"><Avatar emoji={duel.player.avatar} size="sm" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{duel.player.gamer_tag} challenged you</p><p className="text-[11px] text-ink-500">Same {8} questions · {new Date(duel.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} expiry</p></div>{duel.status === 'pending' ? <><Button size="sm" onClick={() => void respondToDuel(duel.matchId, true)}>Accept & play</Button><Button size="sm" variant="ghost" onClick={() => void respondToDuel(duel.matchId, false)}>Decline</Button></> : <Button size="sm" onClick={() => navigate(`/play/duel/${duel.matchId}`)}>Open match</Button>}</li>)}</ul>}
              {Boolean(data?.outgoingDuels.length) && <ul className="mt-2 space-y-2">{data?.outgoingDuels.map((duel) => <li key={duel.id} className="flex items-center gap-3 rounded-xl border border-white/[.06] bg-ink-900/40 p-3"><Avatar emoji={duel.player.avatar} size="sm" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">vs. {duel.player.gamer_tag}</p><p className="text-[11px] text-ink-500">{duel.status === 'accepted' ? 'Accepted — match ready' : `Waiting for acceptance · expires ${new Date(duel.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}</p></div>{duel.status === 'accepted' && <Button size="sm" onClick={() => navigate(`/play/duel/${duel.matchId}`)}>Open match</Button>}</li>)}</ul>}
            </Card>
          ) : null}

          <Card className="p-5">
            <SectionTitle eyebrow="Discover" title="Players near your level" />
            <ul className="grid gap-2 sm:grid-cols-2">
              {data?.suggestions.map((p) => (
                <li key={p.id} className="flex items-center gap-2.5 rounded-xl border border-white/[0.05] p-2.5">
                  <Avatar emoji={p.avatar} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">{p.gamer_tag}</p>
                    <p className="text-[11px] text-ink-500">Level {p.level}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Add ${p.gamer_tag}`}
                    onClick={() =>
                      action.mutate(
                        { action: 'request', tag: p.gamer_tag },
                        { onSuccess: () => toast('Friend request sent', 'success') }
                      )
                    }
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-white">
              <Search className="h-4 w-4 text-violet-300" /> Add a friend
            </h2>
            <p className="mb-4 text-xs leading-relaxed text-ink-400">
              Ask a classmate for their gamer tag. Real names and emails are never searchable.
            </p>
            <Field label="Gamer tag" htmlFor="friend-tag" error={tagError}>
              <Input
                id="friend-tag"
                value={tag}
                onChange={(e) => setTag(e.target.value.toLowerCase())}
                placeholder="e.g. rohan_9b"
                invalid={Boolean(tagError)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    sendRequest();
                  }
                }}
              />
            </Field>
            <Button className="mt-3 w-full" loading={action.isPending} onClick={sendRequest} icon={<MessageSquarePlus className="h-4 w-4" />}>
              Send friend request
            </Button>
            {data && data.outgoing > 0 && (
              <p className="mt-2 text-[11px] text-ink-500">
                {data.outgoing} request{data.outgoing === 1 ? '' : 's'} awaiting a reply
              </p>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
              <Swords className="h-4 w-4 text-violet-300" /> How duels work
            </h2>
            <ul className="space-y-2 text-xs leading-relaxed text-ink-400">
              <li>Both players get the exact same eight questions.</li>
              <li>Answers are graded on the server — never in the browser.</li>
              <li>The higher score wins; equal scores are a draw.</li>
              <li>Rating moves by a K=24 Elo update against your rival.</li>
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldOff className="h-4 w-4 text-rose-400" /> Staying safe
            </h2>
            <p className="text-xs leading-relaxed text-ink-400">
              There is no public messaging in Math Arena. If a player behaves inappropriately, report
              them from their profile card and a moderator will review it. Blocking hides a player from
              your squad list permanently.
            </p>
          </Card>
        </div>
      </div>

      <Modal
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        title={`Report ${reportTarget?.label || ''}`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setReportTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={action.isPending}
              onClick={() => {
                if (!reportTarget) return;
                action.mutate(
                  {
                    action: 'report',
                    tag: reportTarget.tag,
                    reason: reportReason,
                    detail: reportDetail,
                  },
                  {
                    onSuccess: () => {
                      toast('Report submitted for review', 'success');
                      setReportTarget(null);
                      setReportDetail('');
                    },
                    onError: (e: Error) => toast(e.message, 'error'),
                  }
                );
              }}
            >
              Submit report
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Reason" htmlFor="report-reason">
            <Select id="report-reason" value={reportReason} onChange={(e) => setReportReason(e.target.value)}>
              {[
                'Inappropriate behaviour',
                'Suspected cheating',
                'Offensive gamer tag',
                'Spam or abuse',
                'Other',
              ].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Field>
          <Field label="Details (optional)" htmlFor="report-detail">
            <Textarea
              id="report-detail"
              value={reportDetail}
              onChange={(e) => setReportDetail(e.target.value)}
              placeholder="What happened?"
              maxLength={400}
            />
          </Field>
          <p className="text-[11px] leading-relaxed text-ink-500">
            Reports are visible only to administrators. The reported player is not told who reported
            them.
          </p>
        </div>
      </Modal>
    </div>
  );
}
