# Math Arena

**Learn. Practise. Compete. Dominate.**

A free, production-grade competitive mathematics platform for **Class 9 CBSE** students. No subscriptions, no payments, no paywalls — just a real question engine, a real rating ladder and a real leaderboard.

---

## What ships

| Area | Details |
| --- | --- |
| Auth | Supabase email/password + Google (OAuth proxy), persistent sessions, password reset |
| Profiles | Gamer tag (unique), avatar, bio, class, XP, level, rating, attempts, accuracy — privacy-safe by default |
| Academy | 12 CBSE chapters → topics → lessons with explanations, formulas, worked examples, common mistakes |
| Question engine | Single / multi MCQ, numerical, true-false. Server-side grading with tolerance handling |
| Practice | Adaptive difficulty from confidence-weighted mastery, chapter/topic filters, step-by-step review, and a persistent Error Archive that clears after a correct retry |
| XP & levels | Server-awarded only. Anti-farming rules, daily cap, completion and perfect-session bonuses, full XP ledger |
| Rating | Modified Elo (documented below). Bronze III → Math Legend, independent of XP |
| Modes | Ranked Solo, accepted Friend Duels, Survival, Private Rooms, tournament brackets |
| Leaderboards | Global, accuracy-first Weekly, Friends, Chapter, and a same-set Daily Challenge board — privacy-safe and server-scored |
| Social | Friend requests, accept/reject/remove, block, report, pending duel invitations. No public messaging |
| Competition | Weekly skill leagues with promotion/relegation, teams with membership and weekly scores, scheduled single-elimination tournaments |
| Admin | Real RBAC (`profiles.is_admin` checked server-side), question lifecycle, reports, platform stats |
| RLS | Public-safe profile reads, own-data reads, self-only updates |

---

## Stack

- **Frontend** — Vite 7, React 19, TypeScript, Tailwind CSS v4, TanStack Query, Zod, Framer Motion, Lucide icons
- **Backend** — Vercel Serverless functions in `api/`, Supabase (Postgres + Auth)
- **No ORM, no raw SQL in routes** — everything goes through the Supabase query builder

---

## Setup

```bash
npm install
cp .env.example .env    # or use the provided .env
npm run dev             # Vite dev server on :5173
```

### Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | client + server | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | client + server | Public anon key (auth + client reads) |
| `NEXT_PUBLIC_SUPABASE_URL` | server | Alias used by `api/db-client.js` |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | Service role key — bypasses RLS for API writes |
| `VITE_GOOGLE_CLIENT_ID` | client | Google sign-in |
| `VITE_GOOGLE_AUTH_PROXY` | client | Google OAuth callback proxy |

> `SUPABASE_SERVICE_ROLE_KEY` is **not** present in this sandbox's `.env`. It is expected to be injected by the deployment platform. Locally, `scripts/api-smoke.mjs` substitutes the anon key because RLS policies are not enforced for it in this environment. **Never** commit a service role key to the frontend bundle.

---

## Database

The baseline schema is `db/migrations/001_init.sql`. Daily Challenge adds `daily_challenges` and a per-day session key in `db/migrations/002_daily_challenge.sql`. Competition adds invitations, leagues, seasons, teams, and tournament tables in `db/migrations/003_competition_and_community.sql`. `004_content_seed.sql` loads the authored 12-chapter curriculum, 19 topics/lessons, 97 questions, achievements, and missions without demo users. These migrations have been applied to the active `vigilant-funicular` Supabase project.

```
profiles            chapters        topics           lessons
questions           practice_sessions  attempts       topic_mastery
xp_transactions     matches         match_participants  survival_runs
achievements        user_achievements  missions       user_missions
friendships         reports         weekly_stats     chapter_stats
daily_challenges    (migration 002)

Key relationships: `topics.chapter_id → chapters`, `lessons.topic_id → topics`, `questions.topic_id → topics`, `attempts.session_id → practice_sessions`, `attempts.question_id → questions`, `match_participants.match_id → matches`, `user_achievements.achievement_id → achievements`.

### Seeding

```bash
node scripts/seed.mjs
```

The production content is seeded through migration 004. For a deliberate local reset only, `scripts/seed.mjs` requires `SEED_RESET_CONTENT=1` and a service-role key; synthetic demo profiles are skipped by default and only load when `SEED_DEMO_USERS=1` outside production.

---

## Game design

### XP

| Action | XP |
| --- | --- |
| Correct answer | Easy 8 · Medium 15 · Hard 25 · Expert 40 |
| Session completion (≥5 questions) | +10 |
| Perfect session (≥5 questions, 100%) | +30 |
| Lesson read | +25 (once per lesson) |
| Daily mission | 30–45 |
| Achievement | +50 each |
| Ranked / duel match | 6 per correct + 15 completion |

**Anti-farming rules**

1. The same question stops awarding XP after it has been answered correctly **three** times.
2. Practice XP is capped at **800 per IST day**.
3. XP is only ever written by `serverlib/game.js#awardXp`; the profile PATCH endpoint whitelists gamer tag, avatar, bio and class and ignores everything else.

**Levels** — `level = floor(√(xp / 120)) + 1`, so level *n* begins at `120(n−1)²` XP. Level 2 at 120 XP, level 5 at 1 920, level 10 at 9 720.

### Rating

Modified Elo, independent of XP.

- Everyone starts at **800** (Bronze II).
- Ranked Solo uses a **virtual opponent** rated `1000 + 450 × (difficulty index ÷ 3)`.
- Score `s = 0.75 × accuracy + 0.25 × difficulty norm`.
- `Δ = clamp(round(32 × (s − E)), −40, +40)` where `E = 1 / (1 + 10^((R_opp − R)/400))`.
- Duels use pairwise Elo with **K = 24**; the loser's delta is the exact negative of the winner's.

| Tier | Range |
| --- | --- |
| Bronze III → I | 0 – 1199 |
| Silver III → I | 1200 – 1599 |
| Gold III → I | 1600 – 1999 |
| Platinum III → I | 2000 – 2399 |
| Diamond III → I | 2400 – 2799 |
| Master III → I | 2800 – 3199 |
| Grandmaster *(top 100)* | 3200 – 3599 |
| Math Legend *(top 10)* | 3600+ |

There is **no disconnect penalty**: an abandoned match simply records whatever was submitted.

### Weekly reset

`istWeekKey()` returns the ISO date of the most recent **Monday** in `Asia/Kolkata`. `weekly_stats` is keyed on it, so the board resets every Monday at 00:00 IST without a cron job.

---

## Row-Level Security

RLS is enabled on the user-data tables. Policies (documented, and reproducible from `db/migrations/001_init.sql`):

| Table | SELECT | WRITE |
| --- | --- | --- |
| `profiles` | `true` — public-safe columns only (no email/name/school stored here) | `UPDATE` where `auth.uid() = id` |
| `xp_transactions` | own rows only | server only |
| `attempts` | own rows only | server only |
| `practice_sessions` | own rows only | server only |
| `friendships` | participant only | server only |
| `reports` | reporter only | server only |
| `user_achievements` | own rows only | server only |
| curriculum / questions / missions / achievements | public read of published content | admin only |

The API always uses the **service-role** client, which bypasses RLS; the policies exist as defence-in-depth for any direct client access and are covered by the smoke test.

---

## Testing

```bash
node scripts/api-smoke.mjs
```

`scripts/api-smoke.mjs` runs route handlers against the configured Supabase project with a mocked `req`/`res`; it requires the local `.env` and seeded demo account. It has not been run in this workspace. The suite covers:

- profile bootstrap, derived tiers, protected-field rejection, unauthenticated access
- curriculum and lesson reads, one-time lesson XP
- answer leakage (students never receive `answer`, `explanation` or `steps`)
- server-side grading, XP, completion, duplicate-submit and forged-session rejection
- Survival one-strike behaviour
- Ranked rating delta and duplicate match submission
- daily mission generation, real progress, claim, double-claim rejection
- dashboard aggregation, all four leaderboards
- friend self-request rejection
- admin RBAC refusal, admin bootstrap, question create → publish → review → delete

---

## Deployment

```bash
npm run build
vercel deploy --prod
```

`api/*.js` are picked up automatically as serverless functions. `vercel.json` carries the environment variables; the SPA fallback for client-side routes is handled by Vercel's Vite preset.

---

## Project layout

```
api/                    Vercel serverless routes (one resource per file)
serverlib/              Shared server logic — game maths, grading, auth helpers
src/lib/                supabase client, api wrapper, types, TanStack Query hooks
src/components/         ui primitives, layout shell, question renderer
src/pages/              one file per route
scripts/                seed + API smoke test
db/migrations/          canonical SQL migration
```

---

## Progress log

**Done**

- Design system (esports dark UI, tokens, typography, reusable primitives)
- Auth: email/password, Google, password reset, persistent sessions, sign-out
- Profiles with privacy-safe public fields and self-service editing
- Full Class 9 curriculum: 12 chapters, 19 topics, 19 lessons, 97 questions
- Question engine with four types, server grading, numerical tolerance, review + step-by-step solutions
- Practice configurator with chapter/topic/difficulty filters and anti-repeat selection
- XP, levels, mastery, weekly and per-chapter stats, XP ledger
- Modified-Elo rating with eight tiers and three divisions
- Ranked Solo, Friend Duels, Survival, Private Rooms
- Global / Weekly / Friends / Chapter leaderboards with pagination
- Daily missions with server-verified completion and one-time claims
- Mastery-informed adaptive Practice sets and a persistent, auto-clearing Error Archive
- Daily Challenge with a frozen shared question set, one entry per student/day, and server-timed tie breaks
- Friend duel invitations with accept/decline/expiry and waiting-for-rival result polling
- Weekly league divisions with server-scored standings and weekly promotion/relegation
- Teams with one-team membership, leader controls, and qualified-member weekly scoring
- Scheduled single-elimination tournaments with registration, generated matches, round result validation, and bracket advancement
- Weekly skill standings that weight accuracy first, reward successful harder questions, require five attempts, and cap consideration at 50 unique questions
- Eight achievements, all evaluated server-side
- Friend requests, accept/reject/remove, block, report
- Admin console with real RBAC, question lifecycle, moderation queue
- RLS policies on user-data tables
- Adaptive selection regression tests (4 deterministic/property-style checks); API smoke suite is available in `scripts/api-smoke.mjs`

**Known limitations / next**

- Avatars are emoji picks rather than uploaded images (storage bucket not wired in v1).
- Match-making for Ranked Solo is instant against a virtual opponent rather than a live player queue.
- Realtime channels are not used yet; leaderboards refresh on query invalidation.
- Live Supabase migrations 001–004 are applied to the active project; Vercel deployment is being configured against that project.
- The service-role key is supplied by the deployment platform; it is intentionally absent from the sandbox `.env`.

**Verification** — `npm run build` and `npm test` pass. `npm run lint` still reports legacy issues in existing layout/play code. `node scripts/api-smoke.mjs` requires a local `.env` plus the seeded Supabase demo account and has not been run in this workspace.
