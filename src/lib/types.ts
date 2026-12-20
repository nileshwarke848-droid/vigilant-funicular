export type TierName =
  | 'Bronze'
  | 'Silver'
  | 'Gold'
  | 'Platinum'
  | 'Diamond'
  | 'Master'
  | 'Grandmaster'
  | 'Math Legend';

export interface Tier {
  name: TierName;
  min: number;
  max: number;
  color: string;
  glow: string;
  division: string;
  label: string;
  short: string;
  index: number;
}

export interface Profile {
  id: string;
  gamer_tag: string;
  avatar: string;
  bio: string;
  school_class: number;
  xp: number;
  level: number;
  rating: number;
  attempts: number;
  correct_answers: number;
  is_admin: boolean;
  created_at: string;
  accuracy?: number;
  levelProgress?: LevelProgress;
  tier?: Tier;
}

export interface LevelProgress {
  level: number;
  xp: number;
  floor: number;
  next: number;
  into: number;
  span: number;
  pct: number;
}

export interface Topic {
  id: number;
  chapter_id: number;
  title: string;
  slug: string;
  summary: string;
  sort_order: number;
}

export interface Chapter {
  id: number;
  school_class: number;
  subject: string;
  title: string;
  slug: string;
  description: string;
  icon: string;
  sort_order: number;
  topics?: Topic[];
  mastery?: number;
}

export interface LessonExample {
  question: string;
  steps: string[];
}

export interface LessonBody {
  intro: string;
  keyPoints?: string[];
  formulas?: string[];
  examples?: LessonExample[];
  mistakes?: string[];
  summary?: string;
}

export interface Lesson {
  id: number;
  topic_id: number;
  chapter_id: number;
  title: string;
  body: LessonBody;
  read_minutes: number;
  sort_order: number;
  topics?: { title: string; summary: string };
  chapters?: { title: string; slug: string };
}

export interface QuestionOption {
  key: string;
  text: string;
}

export type QuestionType = 'single' | 'multi' | 'numerical' | 'boolean';

export interface PublicQuestion {
  id: number;
  qtype: QuestionType;
  difficulty: string;
  marks: number;
  prompt: string;
  notation: string | null;
  options: QuestionOption[] | null;
  topicId: number;
  chapterId: number;
}

export interface AnswerResult {
  questionId: number;
  correct: boolean;
  xp: number;
  selected: string;
  answer: string;
  qtype: QuestionType;
  prompt: string;
  notation: string | null;
  options: QuestionOption[] | null;
  explanation: string | null;
  steps: string[] | null;
  mistakeTag: string | null;
  difficulty: string;
  topicId: number;
  chapterId: number;
}

export interface Session {
  id: string;
  user_id: string;
  mode: string;
  status: string;
  chapter_id: number | null;
  topic_id: number | null;
  difficulty: string;
  question_ids: number[];
  question_count: number;
  duration_sec: number;
  total: number;
  correct: number;
  accuracy: number;
  time_ms: number;
  xp_earned: number;
  survival_stage: number;
  started_at: string;
  completed_at: string | null;
}

export interface SubmitResponse {
  results: AnswerResult[];
  correct: number;
  total: number;
  accuracy: number;
  timeMs: number;
  xp: number;
  finished: boolean;
  session: Session;
  achievements: Array<{ code: string; name: string; icon: string; description: string }>;
}

export interface Mission {
  id: number;
  code: string;
  title: string;
  description: string;
  icon: string;
  metric: string;
  target: number;
  xpReward: number;
  progress: number;
  completed: boolean;
  claimed: boolean;
}

export interface Achievement {
  id: number;
  code: string;
  name: string;
  description: string;
  icon: string;
  rule: string;
  earnedAt: string | null;
}

export interface LeaderboardEntry {
  position: number;
  id: string;
  gamerTag: string;
  avatar: string;
  rating: number;
  xp: number;
  level: number;
  tier: Tier;
  keyStat: number;
  weekly?: { xp: number; questions: number; correct: number; accuracy?: number; skillScore?: number };
  chapter?: { attempts: number; correct: number; xp: number };
}

export interface LeaderboardResponse {
  type: string;
  page: number;
  pageSize: number;
  total: number;
  entries: LeaderboardEntry[];
}

export interface Friend {
  friendshipId: number;
  user: Profile;
}

export interface SocialData {
  friends: Friend[];
  incoming: Friend[];
  outgoing: number;
  incomingDuels: Array<{ id: string; matchId: string; status: string; createdAt: string; expiresAt: string; player: Profile }>;
  outgoingDuels: Array<{ id: string; matchId: string; status: string; createdAt: string; expiresAt: string; player: Profile }>;
  suggestions: Profile[];
}

export interface DashboardData {
  onboarded: boolean;
  dayKey: string;
  profile: Profile;
  sessions: Session[];
  weakest: Array<{
    topicId: number;
    title: string;
    chapterId: number;
    chapterTitle: string;
    mastery: number;
    attempts: number;
    correct: number;
  }>;
  recommended: Array<{
    topicId: number;
    title: string;
    chapterId: number;
    chapterTitle: string;
    icon: string;
  }>;
  friendsPreview: Array<Profile & { isMe: boolean }>;
  missions: Array<{
    id: number;
    title: string;
    icon: string;
    xpReward: number;
    progress: number;
    target: number;
    claimed: boolean;
    dateKey: string;
  }>;
  recentAchievements: Array<{
    id: number;
    name: string;
    icon: string;
    description: string;
    earnedAt: string;
  }>;
  weekly: { xp: number; questions: number; correct: number };
  today: { xp: number };
  chapters: Chapter[];
}

export interface Match {
  id: string;
  mode: string;
  status: string;
  config: Record<string, unknown>;
  question_ids: number[];
  created_by: string;
  room_code: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  match_participants?: Array<{
    id: number;
    user_id: string;
    correct: number;
    total: number;
    score: number;
    rating_before: number;
    rating_after: number | null;
    is_winner: boolean | null;
    submitted_at: string | null;
    profiles?: { gamer_tag: string; avatar: string; rating: number } | null;
  }>;
}

export interface MatchSubmitResponse {
  results: AnswerResult[];
  correct: number;
  total: number;
  accuracy: number;
  score: number;
  xp: number;
  ratingDelta: number;
  rating: number;
  waiting: boolean;
  outcome: {
    type: string;
    delta: number;
    rating: number;
    won?: boolean;
    draw?: boolean;
  } | null;
  achievements: Array<{ code: string; name: string; icon: string; description: string }>;
}
