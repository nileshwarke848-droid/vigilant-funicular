-- P1/P2 competition schema. API access uses the server-side service-role client;
-- browser access is intentionally denied by RLS. Apply after 002_daily_challenge.sql.
create table if not exists public.match_invitations (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null unique references public.matches(id) on delete cascade,
  inviter_id uuid not null references public.profiles(id) on delete cascade,
  invitee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','expired')),
  created_at timestamptz not null default now(), responded_at timestamptz,
  expires_at timestamptz not null default (now() + interval '7 days'),
  check (inviter_id <> invitee_id)
);
create index if not exists match_invitations_inbox_idx on public.match_invitations (invitee_id,status,created_at desc);
create index if not exists match_invitations_outbox_idx on public.match_invitations (inviter_id,status,created_at desc);
alter table public.match_invitations enable row level security;

create table if not exists public.seasons (
  id serial primary key, slug text not null unique, title text not null,
  starts_at timestamptz not null, ends_at timestamptz not null,
  status text not null default 'upcoming' check(status in ('upcoming','active','completed')),
  created_at timestamptz not null default now(), check(ends_at > starts_at)
);
create table if not exists public.season_results (
  id bigserial primary key, season_id integer not null references public.seasons(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  final_rating integer not null default 0, weekly_points integer not null default 0,
  final_rank integer, league text not null default 'Bronze', rewards jsonb not null default '[]'::jsonb,
  recorded_at timestamptz not null default now(), unique(season_id,user_id)
);
create index if not exists season_results_board_idx on public.season_results(season_id,final_rank);
create table if not exists public.league_memberships (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  league text not null default 'Bronze', division smallint not null default 3 check(division between 1 and 3),
  season_id integer references public.seasons(id) on delete set null,
  week_key text not null default '', points numeric not null default 0, updated_at timestamptz not null default now()
);
create table if not exists public.league_rollovers (
  week_key text primary key, status text not null default 'processing' check(status in ('processing','completed','failed')),
  completed_at timestamptz, error text
);
alter table public.seasons enable row level security;
alter table public.season_results enable row level security;
alter table public.league_memberships enable row level security;
alter table public.league_rollovers enable row level security;

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(), name text not null, tag text not null unique,
  description text not null default '', owner_id uuid not null references public.profiles(id) on delete cascade,
  is_open boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.team_memberships (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  role text not null default 'member' check(role in ('leader','member')),
  status text not null default 'active' check(status in ('active','invited')),
  joined_at timestamptz not null default now(), primary key(team_id,user_id)
);
create table if not exists public.team_weekly_stats (
  team_id uuid not null references public.teams(id) on delete cascade,
  week_key text not null, points numeric not null default 0, qualified_members integer not null default 0,
  updated_at timestamptz not null default now(), primary key(team_id,week_key)
);
create index if not exists team_weekly_board_idx on public.team_weekly_stats(week_key,points desc);
alter table public.teams enable row level security;
alter table public.team_memberships enable row level security;
alter table public.team_weekly_stats enable row level security;

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(), name text not null, description text not null default '',
  status text not null default 'registration' check(status in ('registration','active','completed','cancelled')),
  starts_at timestamptz not null, registration_deadline timestamptz not null,
  bracket_size integer not null check(bracket_size in (4,8,16,32)),
  question_count integer not null default 8 check(question_count in (8,12,16)),
  participant_count integer not null default 0,
  created_by uuid not null references public.profiles(id) on delete cascade,
  winner_entry_id uuid, created_at timestamptz not null default now(), started_at timestamptz, completed_at timestamptz
);
create table if not exists public.tournament_entries (
  id uuid primary key default gen_random_uuid(), tournament_id uuid not null references public.tournaments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade, seed integer not null,
  rating_at_entry integer not null default 800,
  status text not null default 'registered' check(status in ('registered','active','eliminated','winner')),
  joined_at timestamptz not null default now(), unique(tournament_id,user_id), unique(tournament_id,seed)
);
create table if not exists public.tournament_rounds (
  id bigserial primary key, tournament_id uuid not null references public.tournaments(id) on delete cascade,
  round_number integer not null, match_number integer not null,
  bracket_a_id uuid references public.tournament_entries(id) on delete set null,
  bracket_b_id uuid references public.tournament_entries(id) on delete set null,
  match_id uuid references public.matches(id) on delete set null,
  winner_entry_id uuid references public.tournament_entries(id) on delete set null,
  status text not null default 'waiting' check(status in ('waiting','completed')),
  completed_at timestamptz, unique(tournament_id,round_number,match_number)
);
alter table public.tournaments add constraint tournaments_winner_entry_fk foreign key(winner_entry_id) references public.tournament_entries(id) on delete set null;
create index if not exists tournament_rounds_lookup_idx on public.tournament_rounds(tournament_id,round_number,match_number);
alter table public.tournaments enable row level security;
alter table public.tournament_entries enable row level security;
alter table public.tournament_rounds enable row level security;
