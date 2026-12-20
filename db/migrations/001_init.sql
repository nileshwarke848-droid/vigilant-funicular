-- Math Arena — canonical schema.
-- The hosted environment created these tables through the Supabase tooling;
-- this file is the reproducible migration, including the UNIQUE constraints
-- and indexes that the table tool cannot express.

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key,
  gamer_tag text not null unique,
  avatar text not null default '🧮',
  bio text not null default '',
  school_class integer not null default 9,
  xp integer not null default 0,
  level integer not null default 1,
  rating integer not null default 800,
  attempts integer not null default 0,
  correct_answers integer not null default 0,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.chapters (
  id serial primary key,
  school_class integer not null default 9,
  subject text not null default 'Mathematics',
  title text not null,
  slug text not null unique,
  description text not null default '',
  icon text not null default '📐',
  sort_order integer not null default 0
);

create table public.achievements (
  id serial primary key,
  code text not null unique,
  name text not null,
  description text not null default '',
  icon text not null default '🏆',
  rule text not null default ''
);

create table public.missions (
  id serial primary key,
  code text not null unique,
  title text not null,
  description text not null default '',
  icon text not null default '🎯',
  metric text not null,
  target integer not null default 1,
  xp_reward integer not null default 25,
  active boolean not null default true,
  sort_order integer not null default 0
);

create table public.topics (
  id serial primary key,
  chapter_id integer not null references public.chapters(id) on delete cascade,
  title text not null,
  slug text not null,
  summary text not null default '',
  sort_order integer not null default 0,
  unique (chapter_id, slug)
);

create table public.lessons (
  id serial primary key,
  topic_id integer not null references public.topics(id) on delete cascade,
  chapter_id integer not null references public.chapters(id) on delete cascade,
  title text not null,
  body jsonb not null default '{}'::jsonb,
  read_minutes integer not null default 4,
  sort_order integer not null default 0
);

create table public.questions (
  id serial primary key,
  chapter_id integer not null references public.chapters(id) on delete cascade,
  topic_id integer not null references public.topics(id) on delete cascade,
  difficulty text not null default 'Medium',
  qtype text not null default 'single',
  marks integer not null default 4,
  prompt text not null,
  notation text,
  options jsonb,
  answer text not null,
  tolerance double precision not null default 0.001,
  explanation text,
  steps jsonb,
  mistake_tag text,
  status text not null default 'published',
  created_by uuid,
  created_at timestamptz not null default now()
);
create index questions_topic_status_idx on public.questions (topic_id, status);
create index questions_chapter_status_idx on public.questions (chapter_id, status);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  mode text not null default 'practice',
  status text not null default 'active',
  config jsonb not null default '{}'::jsonb,
  question_ids jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles(id) on delete cascade,
  room_code text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz
);
create unique index matches_room_code_idx on public.matches (room_code) where room_code is not null;

create table public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null default 'practice',
  chapter_id integer references public.chapters(id) on delete set null,
  topic_id integer references public.topics(id) on delete set null,
  difficulty text not null default 'mixed',
  question_ids jsonb not null default '[]'::jsonb,
  question_count integer not null default 0,
  duration_sec integer not null default 900,
  total integer not null default 0,
  correct integer not null default 0,
  accuracy double precision not null default 0,
  time_ms integer not null default 0,
  xp_earned integer not null default 0,
  survival_stage integer not null default 0,
  status text not null default 'active',
  started_at timestamptz not null default now(),
  completed_at timestamptz
);
create index practice_sessions_user_idx on public.practice_sessions (user_id, started_at desc);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.practice_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_id integer not null references public.questions(id) on delete cascade,
  selected text,
  is_correct boolean not null default false,
  time_ms integer not null default 0,
  created_at timestamptz not null default now()
);
create index attempts_user_time_idx on public.attempts (user_id, created_at desc);
create index attempts_session_idx on public.attempts (session_id);
create unique index attempts_session_question_idx on public.attempts (session_id, question_id);

create table public.topic_mastery (
  id serial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  topic_id integer not null references public.topics(id) on delete cascade,
  chapter_id integer not null references public.chapters(id) on delete cascade,
  attempts integer not null default 0,
  correct integer not null default 0,
  mastery double precision not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, topic_id)
);

create table public.xp_transactions (
  id serial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null default 0,
  reason text not null default 'practice',
  ref_id text,
  created_at timestamptz not null default now()
);
create index xp_transactions_user_time_idx on public.xp_transactions (user_id, created_at desc);

create table public.match_participants (
  id serial primary key,
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  correct integer not null default 0,
  total integer not null default 0,
  score double precision not null default 0,
  answers jsonb,
  rating_before integer not null default 800,
  rating_after integer,
  submitted_at timestamptz,
  is_winner boolean,
  unique (match_id, user_id)
);

create table public.survival_runs (
  id serial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  stage integer not null default 0,
  correct integer not null default 0,
  is_best boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.user_achievements (
  id serial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id integer not null references public.achievements(id) on delete cascade,
  earned_at timestamptz not null default now(),
  unique (user_id, achievement_id)
);

create table public.user_missions (
  id serial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  mission_id integer not null references public.missions(id) on delete cascade,
  date_key text not null,
  progress integer not null default 0,
  completed boolean not null default false,
  claimed boolean not null default false,
  unique (user_id, mission_id, date_key)
);

create table public.friendships (
  id serial primary key,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);

create table public.reports (
  id serial primary key,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  detail text not null default '',
  status text not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.weekly_stats (
  id serial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  week_key text not null,
  xp integer not null default 0,
  questions integer not null default 0,
  correct integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, week_key)
);
create index weekly_stats_week_idx on public.weekly_stats (week_key, xp desc);

create table public.chapter_stats (
  id serial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  chapter_id integer not null references public.chapters(id) on delete cascade,
  attempts integer not null default 0,
  correct integer not null default 0,
  xp integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, chapter_id)
);
create index chapter_stats_board_idx on public.chapter_stats (chapter_id, correct desc);

create index profiles_rating_idx on public.profiles (rating desc);
create index profiles_gamer_tag_idx on public.profiles (gamer_tag);

-- ---------------------------------------------------------------- RLS ----
alter table public.profiles enable row level security;
alter table public.xp_transactions enable row level security;
alter table public.attempts enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.friendships enable row level security;
alter table public.reports enable row level security;
alter table public.user_achievements enable row level security;
alter table public.topic_mastery enable row level security;
alter table public.weekly_stats enable row level security;
alter table public.chapter_stats enable row level security;
alter table public.survival_runs enable row level security;
alter table public.user_missions enable row level security;
alter table public.match_participants enable row level security;
alter table public.matches enable row level security;

create policy "profiles public safe read" on public.profiles
  for select using (true);
create policy "profiles self update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "xp own read" on public.xp_transactions
  for select using (auth.uid() = user_id);
create policy "attempts own read" on public.attempts
  for select using (auth.uid() = user_id);
create policy "sessions own read" on public.practice_sessions
  for select using (auth.uid() = user_id);
create policy "friendships participant read" on public.friendships
  for select using (auth.uid() = requester_id or auth.uid() = addressee_id);
create policy "reports own read" on public.reports
  for select using (auth.uid() = reporter_id);
create policy "user achievements own read" on public.user_achievements
  for select using (auth.uid() = user_id);
create policy "topic mastery own read" on public.topic_mastery
  for select using (auth.uid() = user_id);
create policy "weekly stats own read" on public.weekly_stats
  for select using (auth.uid() = user_id);
create policy "chapter stats own read" on public.chapter_stats
  for select using (auth.uid() = user_id);
create policy "survival own read" on public.survival_runs
  for select using (auth.uid() = user_id);
create policy "user missions own read" on public.user_missions
  for select using (auth.uid() = user_id);
create policy "match participants own read" on public.match_participants
  for select using (auth.uid() = user_id);
create policy "matches participant read" on public.matches
  for select using (
    auth.uid() = created_by
    or exists (select 1 from public.match_participants mp where mp.match_id = matches.id and mp.user_id = auth.uid())
  );
