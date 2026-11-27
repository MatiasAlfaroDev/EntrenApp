-- Access model tests. Run: supabase test db
-- Cast: C = coach (org owner), A = athlete who links via invite, B = athlete with no coach.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(28);

-- ── fixtures (as postgres) ──
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000c1', 'coach@test', '{"full_name":"Coach"}'),
  ('00000000-0000-0000-0000-0000000000a1', 'a@test', '{"full_name":"Ana"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'b@test', '{}');
insert into organizations (id, name) values ('00000000-0000-0000-0000-00000000000f', 'Gym');
insert into org_members values ('00000000-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-0000000000c1', 'owner');
insert into invites (org_id, coach_id, code) values
  ('00000000-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-0000000000c1', 'JOIN1234');

select is((select full_name from profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'Ana',
  'signup trigger creates the profile');

create function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_admin() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;

-- ── A trains alone before having a coach ──
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into sessions (id, name, status) values ('00000000-0000-0000-0000-00000000005a', 'Pierna', 'done');
insert into set_logs (session_id, exercise_id, set_no, load_kg, reps, completed_at)
  select '00000000-0000-0000-0000-00000000005a', id, 1, 100, 5, now() from exercises where name = 'Sentadilla trasera';
insert into exercises (id, owner_id, name, metrics) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000a1', 'Mi ejercicio', '{reps}');
insert into programs (id, athlete_id, name) values ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'Mi rutina');
select is((select count(*)::int from sessions), 1, 'athlete sees own session');
select throws_ok($$insert into exercises (org_id, name, metrics) values ('00000000-0000-0000-0000-00000000000f', 'X', '{reps}')$$,
  '42501', null, 'athlete cannot add to an org library');
select throws_ok($$insert into coach_athletes (org_id, coach_id, athlete_id) values
  ('00000000-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1')$$,
  '42501', null, 'athlete cannot self-link without an invite');

-- ── coach sees nothing of A before the link ──
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is((select count(*)::int from sessions), 0, 'coach cannot see unlinked athlete sessions');
select is((select count(*)::int from profiles where id = '00000000-0000-0000-0000-0000000000a1'), 0, 'coach cannot see unlinked profile');

-- ── A redeems the invite ──
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is(accept_invite(' join1234 '), '00000000-0000-0000-0000-00000000000f'::uuid, 'invite accepted (case and space tolerant)');
select throws_ok($$select accept_invite('JOIN1234')$$, 'P0002', null, 'single-use invite cannot be reused');
select is((select count(*)::int from organizations), 1, 'linked athlete sees the org');
select is((select count(*)::int from profiles where id = '00000000-0000-0000-0000-0000000000c1'), 1, 'athlete sees coach profile');

-- ── coach now sees A's full history, read-only ──
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is((select count(*)::int from sessions where athlete_id = '00000000-0000-0000-0000-0000000000a1'), 1,
  'coach sees sessions logged before the link');
select is((select count(*)::int from set_logs), 1, 'coach sees sets');
select is((select count(*)::int from exercises where id = '00000000-0000-0000-0000-0000000000ea'), 1, 'coach sees athlete private exercise');
select is((select count(*)::int from programs where id = '00000000-0000-0000-0000-0000000000a2'), 1, 'coach sees athlete own routine');
update programs set name = 'hack' where id = '00000000-0000-0000-0000-0000000000a2';
select is((select name from programs where id = '00000000-0000-0000-0000-0000000000a2'), 'Mi rutina', 'coach cannot edit athlete own routine');
select throws_ok($$insert into sessions (athlete_id, name) values ('00000000-0000-0000-0000-0000000000a1', 'fake')$$,
  '42501', null, 'coach cannot log sessions as the athlete');
insert into comments (athlete_id, session_id, body) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000005a', 'Buen trabajo');
select is((select count(*)::int from comments), 1, 'coach comments on athlete session');

-- ── templates and assignment ──
insert into programs (id, org_id, name, sport) values ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-00000000000f', 'Fuerza base', 'gym');
insert into workouts (id, program_id, name) values ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000d1', 'Día 1');
insert into blocks (id, program_id, workout_id, type) values
  ('00000000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2', 'straight');
insert into block_items (program_id, block_id, exercise_id, sets)
  select '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b0', id, '[{"reps":5,"load":{"pct":0.75,"of":"1rm"}}]'
  from exercises where name = 'Sentadilla trasera';
select lives_ok($$select assign_program('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1', '2026-12-01')$$,
  'coach assigns template to linked athlete');
select throws_ok($$select assign_program('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b1', '2026-12-01')$$,
  '42501', null, 'coach cannot assign to an athlete who is not linked');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is((select count(*)::int from programs where id = '00000000-0000-0000-0000-0000000000d1'), 0, 'athlete cannot read the template itself');
select is((select count(*)::int from block_items bi join programs p on p.id = bi.program_id
           where p.source_id = '00000000-0000-0000-0000-0000000000d1'), 1, 'athlete reads the full assigned copy');
update programs set name = 'hack' where source_id = '00000000-0000-0000-0000-0000000000d1';
select is((select name from programs where source_id = '00000000-0000-0000-0000-0000000000d1'), 'Fuerza base', 'athlete cannot edit assigned program');
select throws_ok($$update coach_athletes set coach_id = '00000000-0000-0000-0000-0000000000b1'$$,
  '42501', null, 'athlete cannot reassign the link to another coach');

-- ── B, a stranger, sees none of it ──
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from sessions) + (select count(*)::int from programs) + (select count(*)::int from comments)
          + (select count(*)::int from exercises where owner_id is not null), 0, 'unrelated athlete sees nothing');
select ok((select count(*) from exercises) > 20, 'everyone sees the global library');

-- ── A ends the link → coach loses access ──
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
update coach_athletes set status = 'ended', ended_at = now() where athlete_id = '00000000-0000-0000-0000-0000000000a1';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select is((select count(*)::int from sessions), 0, 'coach loses access after unlink');

-- ── anon gets nothing ──
select pg_temp.as_admin();
set local role anon;
select throws_ok($$select * from sessions$$, '42501', null, 'anon cannot read sessions');
select throws_ok($$select accept_invite('JOIN1234')$$, '42501', null, 'anon cannot call accept_invite');

select * from finish();
rollback;
