import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, put, del } from './api';
import type {
  Achievement,
  Chapter,
  DashboardData,
  LeaderboardResponse,
  Lesson,
  Mission,
  Profile,
  Session,
  SocialData,
  Match,
} from './types';

export const queryKeys = {
  me: ['me'] as const,
  dashboard: ['dashboard'] as const,
  curriculum: ['curriculum'] as const,
  missions: ['missions'] as const,
  achievements: ['achievements'] as const,
  social: ['social'] as const,
  leaderboard: (type: string, page: number, chapterId?: number) =>
    ['leaderboard', type, page, chapterId ?? 0] as const,
  matches: ['matches'] as const,
  sessions: ['sessions'] as const,
  profile: (tag: string) => ['profile', tag] as const,
  adminStats: ['adminStats'] as const,
  adminQuestions: ['adminQuestions'] as const,
  adminReports: ['adminReports'] as const,
  mistakes: ['mistakes'] as const,
};

interface MeResponse {
  profile: Profile;
  missions: unknown[];
  achievements: unknown[];
  friends: unknown[];
}

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: () => get<MeResponse>('/api/me'),
    staleTime: 15_000,
  });
}

export function useDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => get<DashboardData>('/api/dashboard'),
    staleTime: 10_000,
  });
}

export function useCurriculum() {
  return useQuery({
    queryKey: queryKeys.curriculum,
    queryFn: () => get<{ chapters: Chapter[] }>('/api/curriculum'),
    staleTime: 5 * 60_000,
  });
}

export function useLesson(topicId: number | null) {
  return useQuery({
    queryKey: ['lesson', topicId],
    queryFn: () => get<{ lessons: Lesson[] }>(`/api/lessons?topicId=${topicId}`),
    enabled: Boolean(topicId),
  });
}

export function useMissions() {
  return useQuery({
    queryKey: queryKeys.missions,
    queryFn: () => get<{ dayKey: string; missions: Mission[] }>('/api/missions'),
  });
}

export function useClaimMission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (missionId: number) => post<{ xp: number; claimed: boolean }>('/api/missions', { missionId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.missions });
      qc.invalidateQueries({ queryKey: queryKeys.me });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useAchievements() {
  return useQuery({
    queryKey: queryKeys.achievements,
    queryFn: () => get<{ achievements: Achievement[] }>('/api/achievements'),
  });
}

export function useSocial() {
  return useQuery({
    queryKey: queryKeys.social,
    queryFn: () => get<SocialData>('/api/social'),
    refetchInterval: 10_000,
  });
}

export function useLeaderboard(type: string, page: number, chapterId?: number) {
  return useQuery({
    queryKey: queryKeys.leaderboard(type, page, chapterId),
    queryFn: () =>
      get<LeaderboardResponse>(
        `/api/leaderboard?type=${type}&page=${page}${chapterId ? `&chapterId=${chapterId}` : ''}`
      ),
    staleTime: 15_000,
  });
}

export function useMistakes() {
  return useQuery({
    queryKey: queryKeys.mistakes,
    queryFn: () => get<{ mistakes: Array<{
      questionId: number;
      prompt: string;
      notation: string | null;
      answer: string;
      explanation: string | null;
      steps: string[] | null;
      mistakeTag: string | null;
      difficulty: string;
      selected: string | null;
      attemptedAt: string;
      topicId: number;
      topicTitle: string;
      chapterTitle: string;
    }> }>('/api/mistakes'),
    staleTime: 15_000,
  });
}

export function useMatches() {
  return useQuery({
    queryKey: queryKeys.matches,
    queryFn: () => get<{ matches: Match[] }>('/api/matches'),
  });
}

export function useSessions() {
  return useQuery({
    queryKey: queryKeys.sessions,
    queryFn: () => get<{ sessions: Session[] }>('/api/sessions'),
  });
}

export function useProfile(tag: string) {
  return useQuery({
    queryKey: queryKeys.profile(tag),
    queryFn: () =>
      get<{
        profile: Profile;
        achievements: Array<{ name: string; icon: string; description: string; earnedAt: string }>;
        topTopics: Array<{ title: string; mastery: number; attempts: number }>;
        weakestTopics: Array<{ title: string; mastery: number; attempts: number }>;
        chapterMastery: Array<{ chapterId: number; title: string; icon: string; mastery: number; attempts: number; topics: number }>;
        recentAccuracy: number | null;
        recentSampleSize: number;
      }>(`/api/profile?tag=${tag}`),
    enabled: Boolean(tag),
    retry: false,
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      patch<{ profile: Profile }>('/api/me', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.me });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useSocialAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) => post<{ ok: boolean }>('/api/social', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.social });
      qc.invalidateQueries({ queryKey: queryKeys.me });
    },
  });
}

export function useAdminQuestionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: {
      method: 'POST' | 'PUT' | 'DELETE';
      body: Record<string, unknown>;
    }) => {
      if (vars.method === 'POST') return post('/api/questions', vars.body);
      if (vars.method === 'PUT') return put('/api/questions', vars.body);
      return del('/api/questions', vars.body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.adminQuestions });
      qc.invalidateQueries({ queryKey: queryKeys.curriculum });
      qc.invalidateQueries({ queryKey: queryKeys.adminStats });
    },
  });
}

export function useReportAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) => post<{ ok: boolean }>('/api/social', payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.social }),
  });
}
