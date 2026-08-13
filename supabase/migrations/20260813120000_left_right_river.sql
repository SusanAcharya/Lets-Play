-- Reorient river: 4 rows × 5 columns, left↔ right.
-- Gold (A) starts west (col -1) and walks right to col 4.
-- Teal (B) starts east (col 5) and walks left to col 0.
-- Players pick a ROW (0-3) on the active COLUMN.

alter table private.room_traps
  drop constraint if exists room_traps_a_col_range,
  drop constraint if exists room_traps_b_col_range,
  drop constraint if exists room_traps_a_row_range,
  drop constraint if exists room_traps_b_row_range;

alter table private.room_traps
  add constraint room_traps_a_col_range check (
    player_a_trap_col is null or player_a_trap_col between 0 and 4
  ),
  add constraint room_traps_b_col_range check (
    player_b_trap_col is null or player_b_trap_col between 0 and 4
  ),
  add constraint room_traps_a_row_range check (
    player_a_trap_row is null or player_a_trap_row between 0 and 3
  ),
  add constraint room_traps_b_row_range check (
    player_b_trap_row is null or player_b_trap_row between 0 and 3
  );

create or replace function private.next_col(p_role text, p_position_col int)
returns int
language sql
immutable
set search_path = ''
as $$
  select case
    when p_role = 'PLAYER_A' then p_position_col + 1
    else p_position_col - 1
  end;
$$;

create or replace function private.initial_game_state(p_message text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'turn', 'PLAYER_A_TRAP',
    'active_col', 4,
    'player_a', jsonb_build_object('position_col', -1, 'position_row', null),
    'player_b', jsonb_build_object('position_col', 5, 'position_row', null),
    'winner', null,
    'last_action_msg', p_message,
    'last_event', jsonb_build_object('type', 'WAIT')
  );
$$;

create or replace function private.join_room(p_code text, p_username text)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_username text;
  v_code text;
  v_room public.rooms;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  v_username := private.normalize_username(p_username);
  v_code := upper(trim(p_code));

  select * into v_room from public.rooms where code = v_code for update;
  if not found then raise exception 'Room not found'; end if;
  if v_room.created_at < now() - interval '60 minutes' then
    raise exception 'This room expired after 60 minutes';
  end if;
  if v_room.status <> 'WAITING' then
    raise exception 'This room is no longer accepting players';
  end if;
  if v_room.player_b_id is not null then raise exception 'This room is already full'; end if;
  if v_room.player_a_id = v_uid then raise exception 'You cannot join your own room'; end if;

  update public.rooms
  set
    player_b_id = v_uid,
    player_b_username = v_username,
    status = 'PLAYING',
    game_state = private.initial_game_state(
      v_room.player_a_username
      || ' is hiding a sinking stone on the east column...'
    )
  where id = v_room.id
  returning * into v_room;

  return v_room;
end;
$$;

drop function if exists public.place_trap(uuid, integer);
drop function if exists public.step_on_stone(uuid, integer);
drop function if exists private.place_trap(uuid, integer);
drop function if exists private.step_on_stone(uuid, integer);

create or replace function private.place_trap(p_room_id uuid, p_row int)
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
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  if p_row < 0 or p_row > 3 then raise exception 'Pick a stone between 1 and 4'; end if;
  v_room := private.lock_room(p_room_id);
  if v_room.status <> 'PLAYING' then raise exception 'The match has not started'; end if;
  if v_uid <> v_room.player_a_id and v_uid <> v_room.player_b_id then
    raise exception 'You are not in this room';
  end if;

  v_state := v_room.game_state;
  v_turn := v_state ->> 'turn';

  if v_turn = 'PLAYER_A_TRAP' then
    if v_uid <> v_room.player_a_id then raise exception 'Wait — it is not your trap turn'; end if;
    v_target := private.next_col('PLAYER_B', (v_state #>> '{player_b,position_col}')::int);
    update private.room_traps
    set player_a_trap_col = v_target, player_a_trap_row = p_row
    where room_id = v_room.id;
    v_stepper := coalesce(v_room.player_b_username, 'Player B');
    v_state := jsonb_set(v_state, '{turn}', '"PLAYER_B_STEP"'::jsonb);
    v_state := jsonb_set(v_state, '{active_col}', to_jsonb(v_target));
    v_state := jsonb_set(
      v_state,
      '{last_action_msg}',
      to_jsonb(v_room.player_a_username || ' hid a sinking stone. ' || v_stepper || ' must step...')
    );
    v_state := jsonb_set(
      v_state,
      '{last_event}',
      jsonb_build_object('type', 'TRAP_SET', 'by', 'PLAYER_A', 'col', v_target)
    );
  elsif v_turn = 'PLAYER_B_TRAP' then
    if v_uid <> v_room.player_b_id then raise exception 'Wait — it is not your trap turn'; end if;
    v_target := private.next_col('PLAYER_A', (v_state #>> '{player_a,position_col}')::int);
    update private.room_traps
    set player_b_trap_col = v_target, player_b_trap_row = p_row
    where room_id = v_room.id;
    v_stepper := v_room.player_a_username;
    v_state := jsonb_set(v_state, '{turn}', '"PLAYER_A_STEP"'::jsonb);
    v_state := jsonb_set(v_state, '{active_col}', to_jsonb(v_target));
    v_state := jsonb_set(
      v_state,
      '{last_action_msg}',
      to_jsonb(v_room.player_b_username || ' hid a sinking stone. ' || v_stepper || ' must step...')
    );
    v_state := jsonb_set(
      v_state,
      '{last_event}',
      jsonb_build_object('type', 'TRAP_SET', 'by', 'PLAYER_B', 'col', v_target)
    );
  else
    raise exception 'It is not time to set a trap';
  end if;

  update public.rooms set game_state = v_state where id = v_room.id returning * into v_room;
  return v_room;
end;
$$;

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
  v_trap_col int;
  v_next_for_other int;
begin
  if v_uid is null then raise exception 'Sign in required'; end if;
  if p_row < 0 or p_row > 3 then raise exception 'Pick a stone between 1 and 4'; end if;
  v_room := private.lock_room(p_room_id);
  if v_room.status <> 'PLAYING' then raise exception 'The match has not started'; end if;
  if v_uid <> v_room.player_a_id and v_uid <> v_room.player_b_id then
    raise exception 'You are not in this room';
  end if;

  v_state := v_room.game_state;
  v_turn := v_state ->> 'turn';

  if v_turn = 'PLAYER_B_STEP' then
    if v_uid <> v_room.player_b_id then raise exception 'Wait — it is not your step'; end if;
    v_target := private.next_col('PLAYER_B', (v_state #>> '{player_b,position_col}')::int);
    select player_a_trap_row, player_a_trap_col
    into v_trap_row, v_trap_col
    from private.room_traps where room_id = v_room.id;
    if v_trap_row is null then raise exception 'The trap has not been set yet'; end if;

    if v_trap_row = p_row then
      v_state := jsonb_set(v_state, '{player_b,position_col}', '5'::jsonb);
      v_state := jsonb_set(v_state, '{player_b,position_row}', 'null'::jsonb);
      update private.room_traps
      set player_a_trap_row = null, player_a_trap_col = null
      where room_id = v_room.id;
      v_next_for_other := private.next_col(
        'PLAYER_A',
        (v_state #>> '{player_a,position_col}')::int
      );
      v_state := jsonb_set(v_state, '{turn}', '"PLAYER_B_TRAP"'::jsonb);
      v_state := jsonb_set(v_state, '{active_col}', to_jsonb(v_next_for_other));
      v_state := jsonb_set(
        v_state,
        '{last_action_msg}',
        to_jsonb(
          v_room.player_b_username
          || ' sank! Back to the east bank. Now '
          || v_room.player_b_username
          || ' hides a sinking stone for '
          || v_room.player_a_username
          || '...'
        )
      );
      v_state := jsonb_set(
        v_state,
        '{last_event}',
        jsonb_build_object('type', 'HIT', 'by', 'PLAYER_B', 'col', v_target, 'row', p_row)
      );
    else
      v_state := jsonb_set(v_state, '{player_b,position_col}', to_jsonb(v_target));
      v_state := jsonb_set(v_state, '{player_b,position_row}', to_jsonb(p_row));
      update private.room_traps
      set player_a_trap_row = null, player_a_trap_col = null
      where room_id = v_room.id;

      if v_target = 0 then
        v_state := jsonb_set(v_state, '{winner}', '"PLAYER_B"'::jsonb);
        v_state := jsonb_set(
          v_state,
          '{last_action_msg}',
          to_jsonb(v_room.player_b_username || ' reached the west bank and wins!')
        );
        v_state := jsonb_set(
          v_state,
          '{last_event}',
          jsonb_build_object('type', 'WIN', 'by', 'PLAYER_B', 'col', v_target, 'row', p_row)
        );
        update public.rooms
        set game_state = v_state, status = 'FINISHED'
        where id = v_room.id
        returning * into v_room;
        return v_room;
      end if;

      v_next_for_other := private.next_col(
        'PLAYER_A',
        (v_state #>> '{player_a,position_col}')::int
      );
      v_state := jsonb_set(v_state, '{turn}', '"PLAYER_B_TRAP"'::jsonb);
      v_state := jsonb_set(v_state, '{active_col}', to_jsonb(v_next_for_other));
      v_state := jsonb_set(
        v_state,
        '{last_action_msg}',
        to_jsonb(
          v_room.player_b_username
          || ' is safe. '
          || v_room.player_b_username
          || ' now hides a sinking stone for '
          || v_room.player_a_username
          || '...'
        )
      );
      v_state := jsonb_set(
        v_state,
        '{last_event}',
        jsonb_build_object('type', 'SAFE', 'by', 'PLAYER_B', 'col', v_target, 'row', p_row)
      );
    end if;

  elsif v_turn = 'PLAYER_A_STEP' then
    if v_uid <> v_room.player_a_id then raise exception 'Wait — it is not your step'; end if;
    v_target := private.next_col('PLAYER_A', (v_state #>> '{player_a,position_col}')::int);
    select player_b_trap_row, player_b_trap_col
    into v_trap_row, v_trap_col
    from private.room_traps where room_id = v_room.id;
    if v_trap_row is null then raise exception 'The trap has not been set yet'; end if;

    if v_trap_row = p_row then
      v_state := jsonb_set(v_state, '{player_a,position_col}', '-1'::jsonb);
      v_state := jsonb_set(v_state, '{player_a,position_row}', 'null'::jsonb);
      update private.room_traps
      set player_b_trap_row = null, player_b_trap_col = null
      where room_id = v_room.id;
      v_next_for_other := private.next_col(
        'PLAYER_B',
        (v_state #>> '{player_b,position_col}')::int
      );
      v_state := jsonb_set(v_state, '{turn}', '"PLAYER_A_TRAP"'::jsonb);
      v_state := jsonb_set(v_state, '{active_col}', to_jsonb(v_next_for_other));
      v_state := jsonb_set(
        v_state,
        '{last_action_msg}',
        to_jsonb(
          v_room.player_a_username
          || ' sank! Back to the west bank. Now '
          || v_room.player_a_username
          || ' hides a sinking stone for '
          || v_room.player_b_username
          || '...'
        )
      );
      v_state := jsonb_set(
        v_state,
        '{last_event}',
        jsonb_build_object('type', 'HIT', 'by', 'PLAYER_A', 'col', v_target, 'row', p_row)
      );
    else
      v_state := jsonb_set(v_state, '{player_a,position_col}', to_jsonb(v_target));
      v_state := jsonb_set(v_state, '{player_a,position_row}', to_jsonb(p_row));
      update private.room_traps
      set player_b_trap_row = null, player_b_trap_col = null
      where room_id = v_room.id;

      if v_target = 4 then
        v_state := jsonb_set(v_state, '{winner}', '"PLAYER_A"'::jsonb);
        v_state := jsonb_set(
          v_state,
          '{last_action_msg}',
          to_jsonb(v_room.player_a_username || ' reached the east bank and wins!')
        );
        v_state := jsonb_set(
          v_state,
          '{last_event}',
          jsonb_build_object('type', 'WIN', 'by', 'PLAYER_A', 'col', v_target, 'row', p_row)
        );
        update public.rooms
        set game_state = v_state, status = 'FINISHED'
        where id = v_room.id
        returning * into v_room;
        return v_room;
      end if;

      v_next_for_other := private.next_col(
        'PLAYER_B',
        (v_state #>> '{player_b,position_col}')::int
      );
      v_state := jsonb_set(v_state, '{turn}', '"PLAYER_A_TRAP"'::jsonb);
      v_state := jsonb_set(v_state, '{active_col}', to_jsonb(v_next_for_other));
      v_state := jsonb_set(
        v_state,
        '{last_action_msg}',
        to_jsonb(
          v_room.player_a_username
          || ' is safe. '
          || v_room.player_a_username
          || ' now hides a sinking stone for '
          || v_room.player_b_username
          || '...'
        )
      );
      v_state := jsonb_set(
        v_state,
        '{last_event}',
        jsonb_build_object('type', 'SAFE', 'by', 'PLAYER_A', 'col', v_target, 'row', p_row)
      );
    end if;
  else
    raise exception 'It is not time to step';
  end if;

  update public.rooms set game_state = v_state where id = v_room.id returning * into v_room;
  return v_room;
end;
$$;

create or replace function public.place_trap(p_room_id uuid, p_row int)
returns public.rooms
language sql
security invoker
set search_path = ''
as $$
  select * from private.place_trap(p_room_id, p_row);
$$;

create or replace function public.step_on_stone(p_room_id uuid, p_row int)
returns public.rooms
language sql
security invoker
set search_path = ''
as $$
  select * from private.step_on_stone(p_room_id, p_row);
$$;

revoke all on function public.place_trap(uuid, int) from public, anon;
revoke all on function public.step_on_stone(uuid, int) from public, anon;
grant execute on function public.place_trap(uuid, int) to authenticated;
grant execute on function public.step_on_stone(uuid, int) to authenticated;
grant execute on function private.place_trap(uuid, int) to authenticated;
grant execute on function private.step_on_stone(uuid, int) to authenticated;
