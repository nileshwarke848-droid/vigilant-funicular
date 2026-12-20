import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Crown, Medal, TrendingUp } from 'lucide-react';
import { PageHeader } from '../components/layout';
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, LoadingBlock, RankBadge, SectionTitle } from '../components/ui';
import { useCurriculum, useLeaderboard } from '../lib/hooks';
import { num, ordinal } from '../lib/rank';

const TABS = [
  { id: 'global', label: 'Global', hint: 'All-time rating' },
  { id: 'weekly', label: 'Weekly', hint: 'Accuracy + difficulty · first 50' },
  { id: 'chapter', label: 'Chapter', hint: 'Best in one chapter' },
  { id: 'friends', label: 'Friends', hint: 'Your squad only' },
];

export default function LeaderboardPage() {
  const [type, setType] = useState('global');
  const [page, setPage] = useState(1);
  const [chapterId, setChapterId] = useState('1');
  const { data: curriculum } = useCurriculum();
  const board = useLeaderboard(type, page, type === 'chapter' ? Number(chapterId) : undefined);

  const chapters = curriculum?.chapters || [];

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Standings"
        title="Leaderboards"
        description="Server-ordered, paginated and privacy-safe. Only gamer tag, avatar, level, rank and rating are ever published."
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setType(t.id);
              setPage(1);
            }}
            aria-pressed={type === t.id}
            className={`rounded-xl border px-4 py-2 text-left transition-all ${
              type === t.id
                ? 'border-violet-400/50 bg-violet-400/10 text-white'
                : 'border-white/[0.07] bg-ink-900/50 text-ink-300 hover:border-white/20'
            }`}
          >
            <span className="block text-sm font-semibold">{t.label}</span>
            <span className="block text-[10px] uppercase tracking-wider text-ink-500">{t.hint}</span>
          </button>
        ))}
      </div>

      {type === 'chapter' && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-ink-400">Chapter</span>
          <div className="flex flex-wrap gap-1.5">
            {chapters.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setChapterId(String(c.id));
                  setPage(1);
                }}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  String(c.id) === chapterId
                    ? 'border-gold-400/50 bg-gold-400/10 text-gold-200'
                    : 'border-white/[0.08] text-ink-400 hover:text-white'
                }`}
              >
                {c.icon} {c.title}
              </button>
            ))}
          </div>
        </div>
      )}

      <Card className="overflow-hidden">
        {board.isLoading ? (
          <div className="space-y-2 p-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton h-14" />
            ))}
          </div>
        ) : board.isError ? (
          <div className="p-6">
            <ErrorState message={board.error?.message || 'Could not load the leaderboard.'} onRetry={() => board.refetch()} />
          </div>
        ) : !board.data?.entries.length ? (
          <EmptyState
            icon={<TrendingUp className="h-7 w-7 text-violet-300" />}
            title="Nobody here yet"
            body={
              type === 'friends'
                ? 'Add friends to see how you rank inside your squad.'
                : type === 'weekly'
                  ? 'Complete at least five questions this week to qualify. Your first 50 unique questions count; repeated grinding cannot raise your score.'
                  : type === 'chapter'
                    ? 'No one has practised this chapter yet. Claim the top spot.'
                    : 'No players yet — create an account to top the board.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-ink-500">
                  <th className="px-5 py-3 font-semibold">#</th>
                  <th className="px-3 py-3 font-semibold">Player</th>
                  <th className="px-3 py-3 font-semibold">Rank</th>
                  <th className="px-3 py-3 font-semibold">Level</th>
                  <th className="px-5 py-3 text-right font-semibold">
                    {type === 'weekly' ? 'Skill score / 100' : type === 'chapter' ? 'Correct' : 'Rating'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {board.data.entries.map((e) => (
                  <tr key={e.id} className="border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.02]">
                    <td className="px-5 py-3">
                      <span
                        className={`grid h-8 w-8 place-items-center rounded-lg font-display text-xs font-bold ${
                          e.position === 1
                            ? 'bg-gold-400/20 text-gold-300'
                            : e.position === 2
                              ? 'bg-white/10 text-ink-200'
                              : e.position === 3
                                ? 'bg-orange-400/15 text-orange-300'
                                : 'bg-white/[0.03] text-ink-400'
                        }`}
                      >
                        {e.position}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar emoji={e.avatar} size="sm" />
                        <div>
                          <Link
                            to={`/profile/${e.gamerTag}`}
                            className="block max-w-[160px] truncate text-sm font-semibold text-white hover:text-violet-300"
                          >
                            {e.gamerTag}
                          </Link>
                          <p className="text-[11px] text-ink-500">
                            {type === 'weekly' ? `${e.weekly?.questions ?? 0} attempts · ${e.weekly?.accuracy ?? 0}% accuracy` : `${num(e.xp)} XP · ${ordinal(e.position)}`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <RankBadge rating={e.rating} size="sm" />
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone="violet">Lvl {e.level}</Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <span className="font-display text-base font-bold text-white">
                        {type === 'weekly' ? `${Number(e.keyStat).toFixed(1)}` : num(e.keyStat)}
                      </span>
                      {e.position <= 3 && (
                        <span className="ml-1.5 inline-flex align-middle">
                          {e.position === 1 ? (
                            <Crown className="h-4 w-4 text-gold-300" />
                          ) : (
                            <Medal className="h-4 w-4 text-ink-400" />
                          )}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {board.data && board.data.total > board.data.pageSize && (
          <div className="flex items-center justify-between border-t border-white/[0.06] px-5 py-3">
            <p className="text-xs text-ink-500">
              Page {board.data.page} of {Math.max(1, Math.ceil(board.data.total / board.data.pageSize))}
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                icon={<ChevronLeft className="h-3.5 w-3.5" />}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= Math.ceil(board.data.total / board.data.pageSize)}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Card className="mt-5 p-4 text-xs leading-relaxed text-ink-500">
        <SectionTitle eyebrow="Method" title="How ordering is decided" className="mb-2" />
        Global ranks by competitive rating, then total XP. Weekly ranks by an accuracy-first skill score with a small bonus for correctly solved harder questions. Only each player’s first 50 unique questions count, and five questions are required to qualify. The weekly board resets Monday at 00:00 IST. Chapter boards rank by correct answers in that chapter. Friends boards include only accepted friendships.
      </Card>
    </div>
  );
}
