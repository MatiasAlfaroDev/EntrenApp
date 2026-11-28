-- Program builder RPCs. Run: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(4);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c2', 'c2@test'),
  ('00000000-0000-0000-0000-0000000000e2', 'stranger@test');
insert into organizations (id, name) values ('00000000-0000-0000-0000-0000000000f2', 'Club');
insert into org_members values ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000c2', 'owner');

create function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
insert into programs (id, org_id, name) values ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000f2', 'Base');
insert into workouts (id, program_id, week, day, name) values
  ('00000000-0000-0000-0000-0000000000a8', '00000000-0000-0000-0000-0000000000a9', 1, 1, 'Pierna');
insert into blocks (id, program_id, workout_id, type) values
  ('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000a8', 'straight');
insert into block_items (program_id, block_id, exercise_id, sets)
  select '00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000a7', id, '[{"reps":5,"load":{"pct":0.75,"of":"1rm"}}]'
  from exercises where name = 'Sentadilla trasera';

select is(copy_week('00000000-0000-0000-0000-0000000000a9', 1, 2), 1, 'coach copies one workout');
select is((select bi.sets from block_items bi join blocks b on b.id = bi.block_id join workouts w on w.id = b.workout_id
           where w.week = 2 and w.program_id = '00000000-0000-0000-0000-0000000000a9'),
          '[{"reps":5,"load":{"pct":0.75,"of":"1rm"}}]'::jsonb, 'week 2 carries the same prescription');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
select is(copy_week('00000000-0000-0000-0000-0000000000a9', 1, 3), 0, 'a stranger copies nothing');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c2');
select is((select count(*)::int from workouts where program_id = '00000000-0000-0000-0000-0000000000a9' and week = 3), 0,
  'and nothing was written');

select * from finish();
rollback;
