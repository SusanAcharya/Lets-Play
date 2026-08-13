-- Double trap when rival is one step from winning.
-- Gold one-away: position_col = 3 (next = 4 win).
-- Teal one-away: position_col = 1 (next = 0 win).

alter table private.room_traps
  add column if not exists player_a_trap_row_2 int,
  add column if not exists player_b_trap_row_2 int;

alter table private.room_traps drop constraint if exists room_traps_a_row2_range;
alter table private.room_traps drop constraint if exists room_traps_b_row2_range;

alter table private.room_traps
  add constraint room_traps_a_row2_range check (
    player_a_trap_row_2 is null or player_a_trap_row_2 between 0 and 3
  ),
  add constraint room_traps_b_row2_range check (
    player_b_trap_row_2 is null or player_b_trap_row_2 between 0 and 3
  );

create or replace function private.initial_game_state(p_message text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'turn', 'PLAYER_A_TRAP',
    'active_col', 4,
    'pending_trap_count', 1,
    'player_a', jsonb_build_object('position_col', -1, 'position_row', null),
    'player_b', jsonb_build_object('position_col', 5, 'position_row', null),
    'winner', null,
    'last_action_msg', p_message,
    'last_event', jsonb_build_object('type', 'WAIT')
  );
$$;

drop function if exists public.place_trap(uuid, integer);
drop function if exists public.place_trap(uuid, integer[]);
drop function if exists private.place_trap(uuid, integer);
drop function if exists private.place_trap(uuid, integer[]);

create or replace function private.place_trap(p_room_id uuid, p_rows int[])
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms;
  v_state jsonb;
  v_turn text;
  v_target int;
  v_stepper text;
  v_count int;
  v_max int := 1;
  v_rival_col int;
  v_row1 int;
  v_row2 int;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  v_room := private.lock_room(p_room_id);
  if v_room.status <> 'PLAYING' then raise exception 'The match has not started'; end if;
  if v_uid <> v_room.player_a_id and v_uid <> v_room.player_b_id then
    raise exception 'You are not in this room';
  end if;

  v_state := v_room.game_state;
  v_turn := v_state ->> 'turn';
  v_count := coalesce(cardinality(p_rows), 0);

  if v_count < 1 then raise exception 'Pick at least one stone'; end if;

  -- normalize / validate rows
  select array_agg(distinct r order by r) into p_rows
  from unnest(p_rows) as r;
  v_count := cardinality(p_rows);

  if exists (select 1 from unnest(p_rows) r where r < 0 or r > 3) then
    raise exception 'Pick stones between 1 and 4';
  end if;

  if v_turn = 'PLAYER_A_TRAP' then
    if v_uid <> v_room.player_a_id then raise exception 'Wait — it is not your trap turn'; end if;
    v_rival_col := (v_state #>> '{player_b,position_col}')::int;
    if v_rival_col = 1 then v_max := 2; end if; -- Teal one away from west win
    if v_count > v_max then
      raise exception 'You can sink at most % stone(s) now', v_max;
    end if;

    v_target := private.next_col('PLAYER_B', v_rival_col);
    v_row1 := p_rows[1];
    v_row2 := case when v_count = 2 then p_rows[2] else null end;

    update private.room_traps
    set player_a_trap_col = v_target,
        player_a_trap_row = v_row1,
        player_a_trap_row_2 = v_row2
    where room_id = v_room.id;

    v_stepper := coalesce(v_room.player_b_username, 'Player B');
    v_state := jsonb_set(v_state, '{turn}', '"PLAYER_B_STEP"'::jsonb);
    v_state := jsonb_set(v_state, '{active_col}', to_jsonb(v_target));
    v_state := jsonb_set(v_state, '{pending_trap_count}', to_jsonb(v_count));
    v_state := jsonb_set(
      v_state,
      '{last_action_msg}',
      to_jsonb(
        v_room.player_a_username
        || ' hid '
        || v_count
        || ' sinking stone'
        || case when v_count > 1 then 's' else '' end
        || '. '
        || v_stepper
        || ' must step...'
      )
    );
    v_state := jsonb_set(
      v_state,
      '{last_event}',
      jsonb_build_object('type', 'TRAP_SET', 'by', 'PLAYER_A', 'col', v_target, 'count', v_count)
    );

  elsif v_turn = 'PLAYER_B_TRAP' then
    if v_uid <> v_room.player_b_id then raise exception 'Wait — it is not your trap turn'; end if;
    v_rival_col := (v_state #>> '{player_a,position_col}')::int;
    if v_rival_col = 3 then v_max := 2; end if; -- Gold one away from east win
    if v_count > v_max then
      raise exception 'You can sink at most % stone(s) now', v_max;
    end if;

    v_target := private.next_col('PLAYER_A', v_rival_col);
    v_row1 := p_rows[1];
    v_row2 := case when v_count = 2 then p_rows[2] else null end;

    update private.room_traps
    set player_b_trap_col = v_target,
        player_b_trap_row = v_row1,
        player_b_trap_row_2 = v_row2
    where room_id = v_room.id;

    v_stepper := v_room.player_a_username;
    v_state := jsonb_set(v_state, '{turn}', '"PLAYER_A_STEP"'::jsonb);
    v_state := jsonb_set(v_state, '{active_col}', to_jsonb(v_target));
    v_state := jsonb_set(v_state, '{pending_trap_count}', to_jsonb(v_count));
    v_state := jsonb_set(
      v_state,
      '{last_action_msg}',
      to_jsonb(
        v_room.player_b_username
        || ' hid '
        || v_count
        || ' sinking stone'
        || case when v_count > 1 then 's' else '' end
        || '. '
        || v_stepper
        || ' must step...'
      )
    );
    v_state := jsonb_set(
      v_state,
      '{last_event}',
      jsonb_build_object('type', 'TRAP_SET', 'by', 'PLAYER_B', 'col', v_target, 'count', v_count)
    );
  else
    raise exception 'It is not time to set a trap';
  end if;

  update public.rooms set game_state = v_state where id = v_room.id returning * into v_room;
  return v_room;
end;
$$;

create or replace function public.place_trap(p_room_id uuid, p_rows int[])
returns public.rooms
language sql
security invoker
set search_path = ''
as $$
  select * from private.place_trap(p_room_id, p_rows);
$$;

revoke all on function public.place_trap(uuid, int[]) from public, anon;
grant execute on function public.place_trap(uuid, int[]) to authenticated;
grant execute on function private.place_trap(uuid, int[]) to authenticated;

create or replace function private.step_on_stone(p_room_id uuid, p_row int)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms;
  v_state jsonb;
  v_turn text;
  v_target int;
  v_trap_row int;
  v_trap_row2 int;
  v_trap_col int;
  v_next_for_other int;
  v_hit boolean;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  if p_row < 0 or p_row > 3 then raise exception 'Pick a stone between 1 and 4'; end if;
  v_room := private.lock_room(p_room_id);
  if v_room.status <> 'PLAYING' then raise exception 'The match has not started'; end if;
  if v_uid <> v_room.player_a_id and v_uid <> v_room.player_b_id then raise exception 'You are not in this room'; end if;
  v_state := v_room.game_state;
  v_turn := v_state ->> 'turn';

  if v_turn = 'PLAYER_B_STEP' then
    if v_uid <> v_room.player_b_id then raise exception 'Wait — it is not your step'; end if;
    v_target := private.next_col('PLAYER_B', (v_state #>> '{player_b,position_col}')::int);
    select player_a_trap_row, player_a_trap_row_2, player_a_trap_col
      into v_trap_row, v_trap_row2, v_trap_col
      from private.room_traps where room_id = v_room.id;
    if v_trap_row is null then raise exception 'The trap has not been set yet'; end if;
    v_hit := (p_row = v_trap_row) or (v_trap_row2 is not null and p_row = v_trap_row2);
    if v_hit then
      v_state := jsonb_set(v_state, '{player_b,position_col}', '5'::jsonb);
      v_state := jsonb_set(v_state, '{player_b,position_row}', 'null'::jsonb);
      update private.room_traps
        set player_a_trap_row = null, player_a_trap_row_2 = null, player_a_trap_col = null
        where room_id = v_room.id;
      v_next_for_other := private.next_col('PLAYER_A', (v_state #>> '{player_a,position_col}')::int);
      v_state := jsonb_set(v_state, '{turn}', '"PLAYER_B_TRAP"'::jsonb);
      v_state := jsonb_set(v_state, '{active_col}', to_jsonb(v_next_for_other));
      v_state := jsonb_set(v_state, '{pending_trap_count}', '1'::jsonb);
      v_state := jsonb_set(v_state, '{last_action_msg}', to_jsonb(v_room.player_b_username || ' sank! Back to the east bank. Now ' || v_room.player_b_username || ' hides a sinking stone for ' || v_room.player_a_username || '...'));
      v_state := jsonb_set(v_state, '{last_event}', jsonb_build_object('type', 'HIT', 'by', 'PLAYER_B', 'col', v_target, 'row', p_row));
    else
      v_state := jsonb_set(v_state, '{player_b,position_col}', to_jsonb(v_target));
      v_state := jsonb_set(v_state, '{player_b,position_row}', to_jsonb(p_row));
      update private.room_traps
        set player_a_trap_row = null, player_a_trap_row_2 = null, player_a_trap_col = null
        where room_id = v_room.id;
      if v_target = 0 then
        v_state := jsonb_set(v_state, '{winner}', '"PLAYER_B"'::jsonb);
        v_state := jsonb_set(v_state, '{pending_trap_count}', '1'::jsonb);
        v_state := jsonb_set(v_state, '{last_action_msg}', to_jsonb(v_room.player_b_username || ' reached the west bank and wins!'));
        v_state := jsonb_set(v_state, '{last_event}', jsonb_build_object('type', 'WIN', 'by', 'PLAYER_B', 'col', v_target, 'row', p_row));
        update public.rooms set game_state = v_state, status = 'FINISHED' where id = v_room.id returning * into v_room;
        return v_room;
      end if;
      v_next_for_other := private.next_col('PLAYER_A', (v_state #>> '{player_a,position_col}')::int);
      v_state := jsonb_set(v_state, '{turn}', '"PLAYER_B_TRAP"'::jsonb);
      v_state := jsonb_set(v_state, '{active_col}', to_jsonb(v_next_for_other));
      v_state := jsonb_set(v_state, '{pending_trap_count}', '1'::jsonb);
      v_state := jsonb_set(v_state, '{last_action_msg}', to_jsonb(v_room.player_b_username || ' is safe. ' || v_room.player_b_username || ' now hides a sinking stone for ' || v_room.player_a_username || '...'));
      v_state := jsonb_set(v_state, '{last_event}', jsonb_build_object('type', 'SAFE', 'by', 'PLAYER_B', 'col', v_target, 'row', p_row));
    end if;
  elsif v_turn = 'PLAYER_A_STEP' then
    if v_uid <> v_room.player_a_id then raise exception 'Wait — it is not your step'; end if;
    v_target := private.next_col('PLAYER_A', (v_state #>> '{player_a,position_col}')::int);
    select player_b_trap_row, player_b_trap_row_2, player_b_trap_col
      into v_trap_row, v_trap_row2, v_trap_col
      from private.room_traps where room_id = v_room.id;
    if v_trap_row is null then raise exception 'The trap has not been set yet'; end if;
    v_hit := (p_row = v_trap_row) or (v_trap_row2 is not null and p_row = v_trap_row2);
    if v_hit then
      v_state := jsonb_set(v_state, '{player_a,position_col}', '-1'::jsonb);
      v_state := jsonb_set(v_state, '{player_a,position_row}', 'null'::jsonb);
      update private.room_traps
        set player_b_trap_row = null, player_b_trap_row_2 = null, player_b_trap_col = null
        where room_id = v_room.id;
      v_next_for_other := private.next_col('PLAYER_B', (v_state #>> '{player_b,position_col}')::int);
      v_state := jsonb_set(v_state, '{turn}', '"PLAYER_A_TRAP"'::jsonb);
      v_state := jsonb_set(v_state, '{active_col}', to_jsonb(v_next_for_other));
      v_state := jsonb_set(v_state, '{pending_trap_count}', '1'::jsonb);
      v_state := jsonb_set(v_state, '{last_action_msg}', to_jsonb(v_room.player_a_username || ' sank! Back to the west bank. Now ' || v_room.player_a_username || ' hides a sinking stone for ' || v_room.player_b_username || '...'));
      v_state := jsonb_set(v_state, '{last_event}', jsonb_build_object('type', 'HIT', 'by', 'PLAYER_A', 'col', v_target, 'row', p_row));
    else
      v_state := jsonb_set(v_state, '{player_a,position_col}', to_jsonb(v_target));
      v_state := jsonb_set(v_state, '{player_a,position_row}', to_jsonb(p_row));
      update private.room_traps
        set player_b_trap_row = null, player_b_trap_row_2 = null, player_b_trap_col = null
        where room_id = v_room.id;
      if v_target = 4 then
        v_state := jsonb_set(v_state, '{winner}', '"PLAYER_A"'::jsonb);
        v_state := jsonb_set(v_state, '{pending_trap_count}', '1'::jsonb);
        v_state := jsonb_set(v_state, '{last_action_msg}', to_jsonb(v_room.player_a_username || ' reached the east bank and wins!'));
        v_state := jsonb_set(v_state, '{last_event}', jsonb_build_object('type', 'WIN', 'by', 'PLAYER_A', 'col', v_target, 'row', p_row));
        update public.rooms set game_state = v_state, status = 'FINISHED' where id = v_room.id returning * into v_room;
        return v_room;
      end if;
      v_next_for_other := private.next_col('PLAYER_B', (v_state #>> '{player_b,position_col}')::int);
      v_state := jsonb_set(v_state, '{turn}', '"PLAYER_A_TRAP"'::jsonb);
      v_state := jsonb_set(v_state, '{active_col}', to_jsonb(v_next_for_other));
      v_state := jsonb_set(v_state, '{pending_trap_count}', '1'::jsonb);
      v_state := jsonb_set(v_state, '{last_action_msg}', to_jsonb(v_room.player_a_username || ' is safe. ' || v_room.player_a_username || ' now hides a sinking stone for ' || v_room.player_b_username || '...'));
      v_state := jsonb_set(v_state, '{last_event}', jsonb_build_object('type', 'SAFE', 'by', 'PLAYER_A', 'col', v_target, 'row', p_row));
    end if;
  else
    raise exception 'It is not time to step';
  end if;

  update public.rooms set game_state = v_state where id = v_room.id returning * into v_room;
  return v_room;
end;
$$;

create or replace function private.get_my_trap(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms;
  v_row int;
  v_row2 int;
  v_col int;
  v_traps jsonb := '[]'::jsonb;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  select * into v_room from public.rooms where id = p_room_id;
  if not found then raise exception 'Room not found'; end if;
  if v_room.created_at < now() - interval '60 minutes' then
    raise exception 'This room expired after 60 minutes';
  end if;
  if v_uid = v_room.player_a_id then
    select player_a_trap_row, player_a_trap_row_2, player_a_trap_col
      into v_row, v_row2, v_col
      from private.room_traps where room_id = p_room_id;
  elsif v_uid = v_room.player_b_id then
    select player_b_trap_row, player_b_trap_row_2, player_b_trap_col
      into v_row, v_row2, v_col
      from private.room_traps where room_id = p_room_id;
  else
    raise exception 'You are not in this room';
  end if;
  if v_col is null or v_row is null then return '[]'::jsonb; end if;
  v_traps := jsonb_build_array(jsonb_build_object('row', v_row, 'col', v_col));
  if v_row2 is not null then
    v_traps := v_traps || jsonb_build_array(jsonb_build_object('row', v_row2, 'col', v_col));
  end if;
  return v_traps;
end;
$$;

create or replace function public.get_my_trap(p_room_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.get_my_trap(p_room_id);
$$;

create or replace function public.step_on_stone(p_room_id uuid, p_row int)
returns public.rooms
language sql
security invoker
set search_path = ''
as $$
  select * from private.step_on_stone(p_room_id, p_row);
$$;
