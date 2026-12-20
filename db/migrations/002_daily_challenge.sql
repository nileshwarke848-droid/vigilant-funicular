-- One fair, shared daily question set per local calendar day and one scored entry per student.
-- Apply after 001_init.sql before deploying the daily challenge API.
alter table public.practice_sessions
  add column if not exists challenge_day date;

create table if not exists public.daily_challenges (
  challenge_day date primary key,
  question_ids jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.daily_challenges enable row level security;

create unique index if not exists practice_sessions_daily_challenge_once
  on public.practice_sessions (user_id, challenge_day)
  where mode = 'daily' and challenge_day is not null;

create index if not exists practice_sessions_daily_challenge_board
  on public.practice_sessions (challenge_day, accuracy desc, correct desc, time_ms asc)
  where mode = 'daily' and status = 'completed';
