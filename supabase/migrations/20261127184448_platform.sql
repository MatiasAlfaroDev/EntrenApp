-- EntrenApp platform schema: coach console + athlete PWA on one database.
-- Access model (see docs/PLAN.md §4):
--   * Athletes own their data. They can sign up and train with no coach.
--   * Staff of an organization (owner/coach) can read everything of every athlete actively linked
--     to that organization, including history from before the link. Linking happens only through
--     an invite code the athlete redeems.
--   * Staff write templates and the program copies assigned to their athletes. Athletes write their
--     own routines, sessions, sets, metrics and check-ins.
-- Units are metric only: kg, cm, m, seconds.

create schema if not exists private;
grant usage on schema private to authenticated;

-- ───────────────────────── Tenancy and people ─────────────────────────

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  brand jsonb not null default '{}'::jsonb,           -- white-label groundwork: colours, logo path
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text check (length(full_name) <= 120),
  avatar_path text,
  birthdate date,
  sex text check (sex in ('f','m','x')),
  height_cm numeric(5,1) check (height_cm between 50 and 260),
  sport text check (length(sport) <= 60),
  created_at timestamptz not null default now()
);

create table public.org_members (
  org_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  role text not null check (role in ('owner','coach')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index org_members_user_idx on public.org_members (user_id);

create table public.coach_athletes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  coach_id uuid not null references public.profiles on delete cascade,
  athlete_id uuid not null references public.profiles on delete cascade,
  status text not null default 'active' check (status in ('active','ended')),
  linked_at timestamptz not null default now(),
  ended_at timestamptz,
  check (coach_id <> athlete_id)
);
create unique index coach_athletes_one_active_idx on public.coach_athletes (org_id, athlete_id) where status = 'active';
create index coach_athletes_athlete_idx on public.coach_athletes (athlete_id) where status = 'active';
create index coach_athletes_coach_idx on public.coach_athletes (coach_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  coach_id uuid not null references public.profiles on delete cascade,
  code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  expires_at timestamptz not null default now() + interval '14 days',
  max_uses int not null default 1 check (max_uses between 1 and 500),
  uses int not null default 0,
  created_at timestamptz not null default now()
);
create index invites_org_idx on public.invites (org_id);
create index invites_coach_idx on public.invites (coach_id);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  name text not null check (length(name) between 1 and 80),
  created_at timestamptz not null default now()
);
create index groups_org_idx on public.groups (org_id);

create table public.group_members (
  group_id uuid not null references public.groups on delete cascade,
  athlete_id uuid not null references public.profiles on delete cascade,
  primary key (group_id, athlete_id)
);
create index group_members_athlete_idx on public.group_members (athlete_id);

-- ───────────────────────── Access helpers ─────────────────────────
-- SECURITY DEFINER so policies can look up membership without recursing through RLS.
-- They live in the unexposed `private` schema and always key on auth.uid().

create function private.is_staff(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.org_members m
                 where m.org_id = p_org and m.user_id = (select auth.uid()));
$$;

create function private.can_view_athlete(p_athlete uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_athlete = (select auth.uid())
      or exists (select 1 from public.coach_athletes ca
                 join public.org_members m on m.org_id = ca.org_id
                 where ca.athlete_id = p_athlete and ca.status = 'active'
                   and m.user_id = (select auth.uid()));
$$;

-- Athlete is linked to an org where the caller is staff, or it's the caller themself
create function private.is_staff_of_athlete(p_org uuid, p_athlete uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.coach_athletes ca
                 join public.org_members m on m.org_id = ca.org_id
                 where ca.org_id = p_org and ca.athlete_id = p_athlete and ca.status = 'active'
                   and m.user_id = (select auth.uid()));
$$;

-- Orgs the caller belongs to, as staff or as an actively linked athlete
create function private.my_orgs() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select org_id from public.org_members where user_id = (select auth.uid())
  union
  select org_id from public.coach_athletes where athlete_id = (select auth.uid()) and status = 'active';
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- ───────────────────────── Exercise library ─────────────────────────

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references public.organizations on delete cascade,  -- coach library
  owner_id uuid references public.profiles on delete cascade,     -- athlete's private exercise
  name text not null check (length(name) between 1 and 120),
  category text not null default 'gym'
    check (category in ('gym','cardio','hyrox','football','speed','mobility','sport','other')),
  metrics text[] not null check (
    cardinality(metrics) between 1 and 6 and
    metrics <@ array['load','reps','rpe','rir','duration','distance','speed','heart_rate',
                     'height','calories','rounds','side','custom']),
  equipment text[] not null default '{}',
  muscles text[] not null default '{}',
  video_url text check (video_url ~ '^https://'),
  instructions text check (length(instructions) <= 4000),
  archived boolean not null default false,
  created_by uuid references public.profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (org_id is null or owner_id is null)                       -- global when both null
);
create index exercises_org_idx on public.exercises (org_id);
create index exercises_owner_idx on public.exercises (owner_id);
create index exercises_created_by_idx on public.exercises (created_by);

-- Results that relative prescriptions resolve against: 1RM, 5 km time, MAS, max HR...
create table public.athlete_tests (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('1rm','tm','5k','mas','max_hr','vo2max','yoyo','custom')),
  exercise_id uuid references public.exercises on delete set null,
  value numeric not null,
  unit text not null check (unit in ('kg','s','m','m/s','km/h','bpm','ml/kg/min','level','')),
  tested_on date not null default current_date,
  notes text,
  recorded_by uuid references public.profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index athlete_tests_athlete_idx on public.athlete_tests (athlete_id, kind, tested_on desc);
create index athlete_tests_exercise_idx on public.athlete_tests (exercise_id);
create index athlete_tests_recorded_by_idx on public.athlete_tests (recorded_by);

-- ───────────────────────── Programs ─────────────────────────
-- One table, three shapes:
--   template        org_id set,  athlete_id null   staff read/write
--   assigned copy   org_id set,  athlete_id set    staff read/write, athlete read
--   own routine     org_id null, athlete_id set    athlete read/write, their coach read

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references public.organizations on delete cascade,
  athlete_id uuid references public.profiles on delete cascade,
  source_id uuid references public.programs on delete set null,   -- template it was copied from
  name text not null check (length(name) between 1 and 120),
  description text,
  sport text check (sport in ('gym','powerlifting','football','hyrox','running','other')),
  weeks int not null default 1 check (weeks between 1 and 104),
  start_date date,                                               -- assigned copies only
  status text not null default 'active' check (status in ('draft','active','archived')),
  created_by uuid references public.profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (org_id is not null or athlete_id is not null)
);
create index programs_org_idx on public.programs (org_id);
create index programs_athlete_idx on public.programs (athlete_id);
create index programs_source_idx on public.programs (source_id);
create index programs_created_by_idx on public.programs (created_by);

create function private.can_read_program(p_program uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.programs p where p.id = p_program and (
    (p.athlete_id is not null and private.can_view_athlete(p.athlete_id)) or
    (p.org_id is not null and private.is_staff(p.org_id))));
$$;

create function private.can_write_program(p_program uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.programs p where p.id = p_program and (
    (p.org_id is null and p.athlete_id = (select auth.uid())) or
    (p.org_id is not null and private.is_staff(p.org_id) and
       (p.athlete_id is null or private.is_staff_of_athlete(p.org_id, p.athlete_id)))));
$$;
revoke execute on function private.can_read_program(uuid), private.can_write_program(uuid) from public, anon;
grant execute on function private.can_read_program(uuid), private.can_write_program(uuid) to authenticated;

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs on delete cascade,
  week int not null default 1 check (week >= 1),
  day int not null default 1 check (day between 1 and 7),
  position int not null default 0,
  name text not null check (length(name) between 1 and 120),
  notes text,
  unique (id, program_id)
);
create index workouts_program_idx on public.workouts (program_id, week, day, position);

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null,
  workout_id uuid not null,
  position int not null default 0,
  type text not null check (type in
    ('straight','superset','circuit','interval','emom','amrap','for_time','continuous','drill','race','note')),
  name text,
  rounds int check (rounds between 1 and 200),
  rest_s int check (rest_s between 0 and 3600),
  config jsonb not null default '{}'::jsonb,       -- timer settings, cap, work/rest, division...
  notes text,
  foreign key (workout_id, program_id) references public.workouts (id, program_id) on delete cascade,
  unique (id, program_id)
);
create index blocks_workout_idx on public.blocks (workout_id, position);
create index blocks_program_idx on public.blocks (program_id);

create table public.block_items (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null,
  block_id uuid not null,
  position int not null default 0,
  exercise_id uuid not null references public.exercises on delete restrict,
  -- per-set targets, e.g. [{"reps":5,"load":{"pct":0.75,"of":"1rm"},"rpe":8}]
  --                       [{"distance":400,"duration":{"pct":1.05,"of":"5k"}}]
  sets jsonb not null default '[]'::jsonb check (jsonb_typeof(sets) = 'array'),
  rest_s int check (rest_s between 0 and 3600),
  notes text,
  foreign key (block_id, program_id) references public.blocks (id, program_id) on delete cascade
);
create index block_items_block_idx on public.block_items (block_id, position);
create index block_items_program_idx on public.block_items (program_id);
create index block_items_exercise_idx on public.block_items (exercise_id);

-- ───────────────────────── Training log ─────────────────────────
-- IDs are generated on the device so the offline outbox can retry safely.

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null default auth.uid() references public.profiles on delete cascade,
  program_id uuid references public.programs on delete set null,
  workout_id uuid references public.workouts on delete set null,
  name text not null check (length(name) between 1 and 120),
  scheduled_for date,
  started_at timestamptz,
  finished_at timestamptz,
  status text not null default 'in_progress' check (status in ('planned','in_progress','done','skipped')),
  rpe numeric(3,1) check (rpe between 1 and 10),     -- session RPE (football load = rpe × minutes)
  duration_s int check (duration_s >= 0),
  notes text,
  source text not null default 'app' check (source in ('app','strava','garmin','import')),
  external_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, athlete_id),
  check (finished_at is null or started_at is null or finished_at >= started_at)
);
create index sessions_athlete_idx on public.sessions (athlete_id, started_at desc);
create index sessions_athlete_updated_idx on public.sessions (athlete_id, updated_at);
create index sessions_program_idx on public.sessions (program_id);
create index sessions_workout_idx on public.sessions (workout_id);
create unique index sessions_external_idx on public.sessions (athlete_id, source, external_id) where external_id is not null;

create table public.set_logs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  athlete_id uuid not null default auth.uid(),
  block_item_id uuid references public.block_items on delete set null,
  exercise_id uuid not null references public.exercises on delete restrict,
  set_no int not null check (set_no >= 1),
  kind text not null default 'work' check (kind in ('warmup','work','drop','failure')),
  load_kg numeric(6,2) check (load_kg >= 0),
  reps int check (reps >= 0),
  rpe numeric(3,1) check (rpe between 1 and 10),
  rir smallint check (rir between 0 and 10),
  duration_s numeric(9,2) check (duration_s >= 0),
  distance_m numeric(9,2) check (distance_m >= 0),
  speed_ms numeric(5,2) check (speed_ms >= 0),
  height_cm numeric(5,1) check (height_cm >= 0),
  calories int check (calories >= 0),
  heart_rate_avg smallint check (heart_rate_avg between 20 and 250),
  rounds int check (rounds >= 0),
  side text check (side in ('L','R')),
  extra jsonb not null default '{}'::jsonb,          -- custom metric, splits, notes
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (session_id, athlete_id) references public.sessions (id, athlete_id) on delete cascade
);
create index set_logs_session_idx on public.set_logs (session_id, set_no);
create index set_logs_athlete_exercise_idx on public.set_logs (athlete_id, exercise_id, completed_at desc);
create index set_logs_athlete_updated_idx on public.set_logs (athlete_id, updated_at);
create index set_logs_block_item_idx on public.set_logs (block_item_id);
create index set_logs_exercise_idx on public.set_logs (exercise_id);

create table public.body_metrics (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null default auth.uid() references public.profiles on delete cascade,
  kind text not null check (kind in ('weight','bodyfat','waist','chest','hip','thigh','arm','calf','neck')),
  value numeric(6,2) not null check (value > 0),     -- kg for weight, % for bodyfat, cm otherwise
  measured_on date not null default current_date,
  created_at timestamptz not null default now(),
  unique (athlete_id, kind, measured_on)
);

create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null default auth.uid() references public.profiles on delete cascade,
  day date not null default current_date,
  sleep smallint check (sleep between 1 and 5),
  soreness smallint check (soreness between 1 and 5),
  stress smallint check (stress between 1 and 5),
  energy smallint check (energy between 1 and 5),
  note text check (length(note) <= 1000),
  created_at timestamptz not null default now(),
  unique (athlete_id, day)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null,
  session_id uuid not null,
  set_log_id uuid references public.set_logs on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  foreign key (session_id, athlete_id) references public.sessions (id, athlete_id) on delete cascade
);
create index comments_session_idx on public.comments (session_id, created_at);
create index comments_athlete_idx on public.comments (athlete_id, created_at desc);
create index comments_set_log_idx on public.comments (set_log_id);
create index comments_author_idx on public.comments (author_id);

-- ───────────────────────── Triggers ─────────────────────────

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create trigger programs_touch before update on public.programs for each row execute function private.touch_updated_at();
create trigger sessions_touch before update on public.sessions for each row execute function private.touch_updated_at();
create trigger set_logs_touch before update on public.set_logs for each row execute function private.touch_updated_at();

-- Every new auth user gets a profile
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(new.raw_user_meta_data->>'full_name', ''));
  return new;
end $$;
revoke execute on function private.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ───────────────────────── Row level security ─────────────────────────

alter table public.organizations  enable row level security;
alter table public.profiles       enable row level security;
alter table public.org_members    enable row level security;
alter table public.coach_athletes enable row level security;
alter table public.invites        enable row level security;
alter table public.groups         enable row level security;
alter table public.group_members  enable row level security;
alter table public.exercises      enable row level security;
alter table public.athlete_tests  enable row level security;
alter table public.programs       enable row level security;
alter table public.workouts       enable row level security;
alter table public.blocks         enable row level security;
alter table public.block_items    enable row level security;
alter table public.sessions       enable row level security;
alter table public.set_logs       enable row level security;
alter table public.body_metrics   enable row level security;
alter table public.checkins       enable row level security;
alter table public.comments       enable row level security;

-- organizations: members and linked athletes read; owners update branding. Creation is done by
-- the platform operator (service role), not from the apps.
create policy org_read on public.organizations for select to authenticated
  using (id in (select private.my_orgs()));
create policy org_update on public.organizations for update to authenticated
  using (exists (select 1 from public.org_members m where m.org_id = id and m.user_id = (select auth.uid()) and m.role = 'owner'))
  with check (exists (select 1 from public.org_members m where m.org_id = id and m.user_id = (select auth.uid()) and m.role = 'owner'));

-- profiles: self; staff see their athletes; athletes see staff of their orgs
create policy profiles_read on public.profiles for select to authenticated
  using (private.can_view_athlete(id)
         or exists (select 1 from public.org_members m where m.user_id = profiles.id and m.org_id in (select private.my_orgs())));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- org_members: visible inside the org; managed by the platform operator for now
create policy org_members_read on public.org_members for select to authenticated
  using (org_id in (select private.my_orgs()));

-- coach_athletes: athlete and org staff read; either side can end a link (column grant limits
-- updates to status/ended_at). Links are created only by accept_invite().
create policy ca_read on public.coach_athletes for select to authenticated
  using (athlete_id = (select auth.uid()) or (select private.is_staff(org_id)));
create policy ca_end on public.coach_athletes for update to authenticated
  using (athlete_id = (select auth.uid()) or (select private.is_staff(org_id)))
  with check (status = 'ended' and (athlete_id = (select auth.uid()) or (select private.is_staff(org_id))));

-- invites: staff only
create policy invites_staff on public.invites for all to authenticated
  using ((select private.is_staff(org_id)))
  with check ((select private.is_staff(org_id)) and coach_id = (select auth.uid()));

-- groups
create policy groups_read on public.groups for select to authenticated
  using (org_id in (select private.my_orgs()));
create policy groups_write on public.groups for all to authenticated
  using ((select private.is_staff(org_id))) with check ((select private.is_staff(org_id)));
create policy group_members_read on public.group_members for select to authenticated
  using (athlete_id = (select auth.uid())
         or exists (select 1 from public.groups g where g.id = group_id and private.is_staff(g.org_id)));
create policy group_members_write on public.group_members for all to authenticated
  using (exists (select 1 from public.groups g where g.id = group_id and private.is_staff(g.org_id)))
  with check (exists (select 1 from public.groups g where g.id = group_id and private.is_staff(g.org_id))
              and exists (select 1 from public.groups g where g.id = group_id and private.is_staff_of_athlete(g.org_id, athlete_id)));

-- exercises: global → everyone; org → its members and linked athletes; private → owner + coach
create policy exercises_read on public.exercises for select to authenticated
  using ((org_id is null and owner_id is null)
         or org_id in (select private.my_orgs())
         or (owner_id is not null and private.can_view_athlete(owner_id)));
create policy exercises_insert on public.exercises for insert to authenticated
  with check ((org_id is not null and owner_id is null and (select private.is_staff(org_id)))
              or (org_id is null and owner_id = (select auth.uid())));
create policy exercises_update on public.exercises for update to authenticated
  using ((org_id is not null and (select private.is_staff(org_id))) or owner_id = (select auth.uid()))
  with check ((org_id is not null and owner_id is null and (select private.is_staff(org_id)))
              or (org_id is null and owner_id = (select auth.uid())));
create policy exercises_delete on public.exercises for delete to authenticated
  using ((org_id is not null and (select private.is_staff(org_id))) or owner_id = (select auth.uid()));

-- athlete tests: athlete and their staff read and write
create policy tests_all on public.athlete_tests for all to authenticated
  using (private.can_view_athlete(athlete_id)) with check (private.can_view_athlete(athlete_id));

-- programs
create policy programs_read on public.programs for select to authenticated
  using ((athlete_id is not null and private.can_view_athlete(athlete_id))
         or (org_id is not null and private.is_staff(org_id)));
create policy programs_insert on public.programs for insert to authenticated
  with check ((org_id is null and athlete_id = (select auth.uid()))
              or (org_id is not null and private.is_staff(org_id)
                  and (athlete_id is null or private.is_staff_of_athlete(org_id, athlete_id))));
create policy programs_update on public.programs for update to authenticated
  using (private.can_write_program(id))
  with check ((org_id is null and athlete_id = (select auth.uid()))
              or (org_id is not null and private.is_staff(org_id)
                  and (athlete_id is null or private.is_staff_of_athlete(org_id, athlete_id))));
create policy programs_delete on public.programs for delete to authenticated
  using (private.can_write_program(id));

-- program children follow their program
create policy workouts_read on public.workouts for select to authenticated using (private.can_read_program(program_id));
create policy workouts_write on public.workouts for all to authenticated
  using (private.can_write_program(program_id)) with check (private.can_write_program(program_id));
create policy blocks_read on public.blocks for select to authenticated using (private.can_read_program(program_id));
create policy blocks_write on public.blocks for all to authenticated
  using (private.can_write_program(program_id)) with check (private.can_write_program(program_id));
create policy block_items_read on public.block_items for select to authenticated using (private.can_read_program(program_id));
create policy block_items_write on public.block_items for all to authenticated
  using (private.can_write_program(program_id)) with check (private.can_write_program(program_id));

-- training log: athlete writes, staff read
create policy sessions_read on public.sessions for select to authenticated using (private.can_view_athlete(athlete_id));
create policy sessions_write on public.sessions for all to authenticated
  using (athlete_id = (select auth.uid())) with check (athlete_id = (select auth.uid()));
create policy set_logs_read on public.set_logs for select to authenticated using (private.can_view_athlete(athlete_id));
create policy set_logs_write on public.set_logs for all to authenticated
  using (athlete_id = (select auth.uid())) with check (athlete_id = (select auth.uid()));
create policy body_metrics_read on public.body_metrics for select to authenticated using (private.can_view_athlete(athlete_id));
create policy body_metrics_write on public.body_metrics for all to authenticated
  using (athlete_id = (select auth.uid())) with check (athlete_id = (select auth.uid()));
create policy checkins_read on public.checkins for select to authenticated using (private.can_view_athlete(athlete_id));
create policy checkins_write on public.checkins for all to authenticated
  using (athlete_id = (select auth.uid())) with check (athlete_id = (select auth.uid()));

-- comments: anyone who can see the athlete reads and posts as themself; authors delete their own
create policy comments_read on public.comments for select to authenticated using (private.can_view_athlete(athlete_id));
create policy comments_insert on public.comments for insert to authenticated
  with check (author_id = (select auth.uid()) and private.can_view_athlete(athlete_id));
create policy comments_delete on public.comments for delete to authenticated
  using (author_id = (select auth.uid()));

-- ───────────────────────── Grants (Data API) ─────────────────────────
-- Explicit, so behaviour doesn't depend on the project's default exposure settings.

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on
  public.groups, public.group_members, public.invites, public.exercises, public.athlete_tests,
  public.programs, public.workouts, public.blocks, public.block_items, public.sessions,
  public.set_logs, public.body_metrics, public.checkins, public.comments
  to authenticated;
grant select on public.organizations, public.org_members, public.profiles, public.coach_athletes to authenticated;
grant update (name, brand) on public.organizations to authenticated;
grant update (full_name, avatar_path, birthdate, sex, height_cm, sport) on public.profiles to authenticated;
grant update (status, ended_at) on public.coach_athletes to authenticated;
revoke update on public.comments from authenticated;

-- ───────────────────────── RPCs ─────────────────────────

-- Athlete redeems a coach's invite code. SECURITY DEFINER because athletes can't insert links
-- themselves. Validates the code and the caller.
create function public.accept_invite(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_inv public.invites;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;

  select * into v_inv from public.invites
   where code = upper(trim(p_code)) and expires_at > now() and uses < max_uses
   for update;
  if not found then raise exception 'invalid or expired invite' using errcode = 'P0002'; end if;
  if v_inv.coach_id = v_uid then raise exception 'cannot accept your own invite' using errcode = '22023'; end if;

  if exists (select 1 from public.coach_athletes
             where org_id = v_inv.org_id and athlete_id = v_uid and status = 'active') then
    update public.coach_athletes set coach_id = v_inv.coach_id
     where org_id = v_inv.org_id and athlete_id = v_uid and status = 'active';
  else
    insert into public.coach_athletes (org_id, coach_id, athlete_id) values (v_inv.org_id, v_inv.coach_id, v_uid);
  end if;

  update public.invites set uses = uses + 1 where id = v_inv.id;
  return v_inv.org_id;
end $$;
revoke execute on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated;

-- Deep-copies a template (or any readable program) for one athlete. SECURITY INVOKER: RLS decides
-- whether the caller may read the source and write the copy.
create function public.assign_program(p_source uuid, p_athlete uuid, p_start date) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_src public.programs;
  v_new uuid := gen_random_uuid();
  w record; b record;
  v_w uuid; v_b uuid;
begin
  select * into v_src from public.programs where id = p_source;
  if not found then raise exception 'program not found' using errcode = 'P0002'; end if;

  insert into public.programs (id, org_id, athlete_id, source_id, name, description, sport, weeks, start_date, status)
  values (v_new, v_src.org_id, p_athlete, v_src.id, v_src.name, v_src.description, v_src.sport, v_src.weeks, p_start, 'active');

  for w in select * from public.workouts where program_id = p_source loop
    v_w := gen_random_uuid();
    insert into public.workouts (id, program_id, week, day, position, name, notes)
    values (v_w, v_new, w.week, w.day, w.position, w.name, w.notes);
    for b in select * from public.blocks where workout_id = w.id loop
      v_b := gen_random_uuid();
      insert into public.blocks (id, program_id, workout_id, position, type, name, rounds, rest_s, config, notes)
      values (v_b, v_new, v_w, b.position, b.type, b.name, b.rounds, b.rest_s, b.config, b.notes);
      insert into public.block_items (program_id, block_id, position, exercise_id, sets, rest_s, notes)
      select v_new, v_b, i.position, i.exercise_id, i.sets, i.rest_s, i.notes
        from public.block_items i where i.block_id = b.id;
    end loop;
  end loop;
  return v_new;
end $$;
revoke execute on function public.assign_program(uuid, uuid, date) from public, anon;
grant execute on function public.assign_program(uuid, uuid, date) to authenticated;

-- ───────────────────────── Realtime ─────────────────────────
-- The coach console watches sessions and sets live. RLS still applies to change events.
alter publication supabase_realtime add table public.sessions, public.set_logs, public.comments;

-- ───────────────────────── Global exercise library (Spanish) ─────────────────────────

insert into public.exercises (name, category, metrics, equipment, muscles, created_by) values
  -- Gym
  ('Sentadilla trasera',        'gym', '{load,reps,rir}', '{barra}',     '{cuadriceps,gluteos}', null),
  ('Sentadilla frontal',        'gym', '{load,reps,rir}', '{barra}',     '{cuadriceps}', null),
  ('Press de banca',            'gym', '{load,reps,rir}', '{barra}',     '{pecho,triceps}', null),
  ('Press inclinado mancuernas','gym', '{load,reps,rir}', '{mancuernas}','{pecho,hombros}', null),
  ('Peso muerto',               'gym', '{load,reps,rir}', '{barra}',     '{isquios,gluteos,espalda}', null),
  ('Peso muerto rumano',        'gym', '{load,reps,rir}', '{barra}',     '{isquios,gluteos}', null),
  ('Press militar',             'gym', '{load,reps,rir}', '{barra}',     '{hombros,triceps}', null),
  ('Dominadas',                 'gym', '{load,reps,rir}', '{barra fija}','{espalda,biceps}', null),
  ('Remo con barra',            'gym', '{load,reps,rir}', '{barra}',     '{espalda}', null),
  ('Hip thrust',                'gym', '{load,reps,rir}', '{barra}',     '{gluteos}', null),
  ('Zancadas',                  'gym', '{load,reps,side}','{mancuernas}','{cuadriceps,gluteos}', null),
  ('Plancha',                   'gym', '{duration}',      '{}',          '{core}', null),
  -- Cardio / running
  ('Carrera',                   'cardio', '{distance,duration,heart_rate}', '{}', '{}', null),
  ('Series en pista',           'cardio', '{distance,duration,heart_rate}', '{}', '{}', null),
  ('Bicicleta',                 'cardio', '{duration,distance,calories}', '{bicicleta}', '{}', null),
  -- Hyrox stations
  ('SkiErg',                    'hyrox', '{distance,duration}', '{skierg}', '{}', null),
  ('Sled push',                 'hyrox', '{load,distance,duration}', '{trineo}', '{}', null),
  ('Sled pull',                 'hyrox', '{load,distance,duration}', '{trineo}', '{}', null),
  ('Burpee broad jumps',        'hyrox', '{distance,duration}', '{}', '{}', null),
  ('Remo ergómetro',            'hyrox', '{distance,duration}', '{remo}', '{}', null),
  ('Farmers carry',             'hyrox', '{load,distance,duration}', '{kettlebells}', '{}', null),
  ('Sandbag lunges',            'hyrox', '{load,distance,duration}', '{saco}', '{}', null),
  ('Wall balls',                'hyrox', '{load,reps,duration}', '{balón medicinal}', '{}', null),
  ('Run 1 km (Hyrox)',          'hyrox', '{distance,duration}', '{}', '{}', null),
  -- Football
  ('Rondo',                     'football', '{duration,rounds,custom}', '{balones,conos}', '{}', null),
  ('Pase y control',            'football', '{duration,reps,custom}', '{balones}', '{}', null),
  ('Sprint lineal',             'speed',    '{distance,duration}', '{}', '{}', null),
  ('Cambio de dirección 5-10-5','speed',    '{duration}', '{conos}', '{}', null),
  ('Intervalos MAS 15/15',      'football', '{duration,distance,rounds}', '{}', '{}', null),
  ('Partido reducido',          'football', '{duration,rpe}', '{balones,petos}', '{}', null),
  ('Salto vertical',            'speed',    '{height,reps}', '{}', '{}', null);
