-- Copies every workout of one week (with its blocks and items) into another week of the same
-- program, appending to what is there. SECURITY INVOKER: RLS decides whether the caller may read
-- and write the program, so a caller without access copies nothing.
create function public.copy_week(p_program uuid, p_from int, p_to int) returns int
language plpgsql security invoker set search_path = '' as $$
declare
  w record; b record;
  v_w uuid; v_b uuid;
  n int := 0;
begin
  if p_from = p_to then return 0; end if;
  for w in select * from public.workouts where program_id = p_program and week = p_from order by day, position loop
    v_w := gen_random_uuid();
    insert into public.workouts (id, program_id, week, day, position, name, notes)
    values (v_w, p_program, p_to, w.day, w.position, w.name, w.notes);
    for b in select * from public.blocks where workout_id = w.id loop
      v_b := gen_random_uuid();
      insert into public.blocks (id, program_id, workout_id, position, type, name, rounds, rest_s, config, notes)
      values (v_b, p_program, v_w, b.position, b.type, b.name, b.rounds, b.rest_s, b.config, b.notes);
      insert into public.block_items (program_id, block_id, position, exercise_id, sets, rest_s, notes)
      select p_program, v_b, i.position, i.exercise_id, i.sets, i.rest_s, i.notes
        from public.block_items i where i.block_id = b.id;
    end loop;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.copy_week(uuid, int, int) from public, anon;
grant execute on function public.copy_week(uuid, int, int) to authenticated;
