-- River Crossing: rooms, secret traps, and turn RPCs.
-- Traps live in a private schema so they never leak through Realtime or the Data API.

create schema if not exists private;

revoke all on schema private from public;
revoke all on schema private from anon, authenticated;

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  player_a_id uuid not null references auth.users (id) on delete cascade,
  player_b_id uuid references auth.users (id) on delete set null,
  player_a_username text not null,
  player_b_username text,
  status text not null default 'WAITING'
    check (status in ('WAITING', 'PLAYING', 'FINISHED')),
  game_state jsonb not null,
  created_at timestamptz not null default now(),
  constraint rooms_code_format check (code ~ '^[A-Z0-9]{6}$'),
  constraint rooms_distinct_players check (player_b_id is null or player_a_id <> player_b_id)
);

create index rooms_player_a_id_idx on public.rooms (player_a_id);
create index rooms_player_b_id_idx on public.rooms (player_b_id);
create index rooms_created_at_idx on public.rooms (created_at);

create table private.room_traps (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  player_a_trap_row int,
  player_a_trap_col int,
  player_b_trap_row int,
  player_b_trap_col int,
  constraint room_traps_a_col_range check (
    player_a_trap_col is null or player_a_trap_col between 0 and 3
  ),
  constraint room_traps_b_col_range check (
    player_b_trap_col is null or player_b_trap_col between 0 and 3
  )
);

alter table public.rooms enable row level security;
alter table public.rooms replica identity full;

revoke insert, update, delete on public.rooms from anon, authenticated;
grant select on public.rooms to authenticated;

create policy "players can read their unexpired rooms"
on public.rooms
for select
to authenticated
using (
  (auth.uid() = player_a_id or auth.uid() = player_b_id)
  and created_at > now() - interval '60 minutes'
);

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'rooms'
  ) then
    execute 'alter publication supabase_realtime add table public.rooms';
  end if;
end;
$$;

create or replace function private.normalize_username(p_username text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_username text;
begin
  v_username := trim(p_username);
  if v_username is null or length(v_username) < 1 then
    raise exception 'Username is required';
  end if;
  if length(v_username) > 16 then
    v_username := left(v_username, 16);
  end if;
  return v_username;
end;
$$;

create or replace function private.generate_room_code()
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_i int;
begin
  loop
    v_code := '';
    for v_i in 1..6 loop
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.rooms r where r.code = v_code);
  end loop;
  return v_code;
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
    'active_row', 4,
    'player_a', jsonb_build_object('position_row', -1, 'position_col', null),
    'player_b', jsonb_build_object('position_row', 5, 'position_col', null),
    'winner', null,
    'last_action_msg', p_message,
    'last_event', jsonb_build_object('type', 'WAIT')
  );
$$;

create or replace function private.next_row(p_role text, p_position_row int)
returns int
language sql
immutable
set search_path = ''
as $$
  select case
    when p_role = 'PLAYER_A' then p_position_row + 1
    else p_position_row - 1
  end;
$$;

create or replace function private.lock_room(p_room_id uuid)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.rooms;
begin
  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_room.created_at < now() - interval '60 minutes' then
    raise exception 'This room expired after 60 minutes';
  end if;

  return v_room;
end;
$$;

create or replace function private.create_room(p_username text)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_username text;
  v_room public.rooms;
begin
  if v_uid is null then
    raise exception 'Sign in required';
  end if;

  v_username := private.normalize_username(p_username);

  insert into public.rooms (
    code,
    player_a_id,
    player_a_username,
    status,
    game_state
  )
  values (
    private.generate_room_code(),
    v_uid,
    v_username,
    'WAITING',
    private.initial_game_state('Waiting for a second player to join...')
  )
  returning * into v_room;

  insert into private.room_traps (room_id) values (v_room.id);

  return v_room;
end;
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
  if v_uid is null then
    raise exception 'Sign in required';
  end if;

  v_username := private.normalize_username(p_username);
  v_code := upper(trim(p_code));

  select * into v_room
  from public.rooms
  where code = v_code
  for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_room.created_at < now() - interval '60 minutes' then
    raise exception 'This room expired after 60 minutes';
  end if;

  if v_room.status <> 'WAITING' then
    raise exception 'This room is no longer accepting players';
  end if;

  if v_room.player_b_id is not null then
    raise exception 'This room is already full';
  end if;

  if v_room.player_a_id = v_uid then
    raise exception 'You cannot join your own room';
  end if;

  update public.rooms
  set
    player_b_id = v_uid,
    player_b_username = v_username,
    status = 'PLAYING',
    game_state = private.initial_game_state(
      v_room.player_a_username
      || ' is hiding a sinking stone on the bottom row...'
    )
  where id = v_room.id
  returning * into v_room;

  return v_room;
end;
$$;

create or replace function private.place_trap(p_room_id uuid, p_col int)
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
  if v_uid is null then
    raise exception 'Sign in required';
  end if;

  if p_col < 0 or p_col > 3 then
    raise exception 'Pick a stone between 1 and 4';
  end if;

  v_room := private.lock_room(p_room_id);

  if v_room.status <> 'PLAYING' then
    raise exception 'The match has not started';
  end if;

  if v_uid <> v_room.player_a_id and v_uid <> v_room.player_b_id then
    raise exception 'You are not in this room';
  end if;

  v_state := v_room.game_state;
  v_turn := v_state ->> 'turn';

  if v_turn = 'PLAYER_A_TRAP' then
    if v_uid <> v_room.player_a_id then
      raise exception 'Wait — it is not your trap turn';
    end if;
    v_target := private.next_row(
      'PLAYER_B',
      (v_state #>> '{player_b,position_row}')::int
    );
    update private.room_traps
    set player_a_trap_row = v_target, player_a_trap_col = p_col
    where room_id = v_room.id;
    v_stepper := coalesce(v_room.player_b_username, 'Player B');
    v_state := jsonb_set(v_state, '{turn}', '"PLAYER_B_STEP"');
    v_state := jsonb_set(v_state, '{active_row}', to_jsonb(v_target));
    v_state := jsonb_set(
      v_state,
      '{last_action_msg}',
      to_jsonb(v_room.player_a_username || ' hid a sinking stone. ' || v_stepper || ' must step...')
    );
    v_state := jsonb_set(
      v_state,
      '{last_event}',
      jsonb_build_object('type', 'TRAP_SET', 'by', 'PLAYER_A', 'row', v_target)
    );
  elsif v_turn = 'PLAYER_B_TRAP' then
    if v_uid <> v_room.player_b_id then
      raise exception 'Wait — it is not your trap turn';
    end if;
    v_target := private.next_row(
      'PLAYER_A',
      (v_state #>> '{player_a,position_row}')::int
    );
    update private.room_traps
    set player_b_trap_row = v_target, player_b_trap_col = p_col
    where room_id = v_room.id;
    v_stepper := v_room.player_a_username;
    v_state := jsonb_set(v_state, '{turn}', '"PLAYER_A_STEP"');
    v_state := jsonb_set(v_state, '{active_row}', to_jsonb(v_target));
    v_state := jsonb_set(
      v_state,
      '{last_action_msg}',
      to_jsonb(v_room.player_b_username || ' hid a sinking stone. ' || v_stepper || ' must step...')
    );
    v_state := jsonb_set(
      v_state,
      '{last_event}',
      jsonb_build_object('type', 'TRAP_SET', 'by', 'PLAYER_B', 'row', v_target)
    );
  else
    raise exception 'It is not time to set a trap';
  end if;

  update public.rooms
  set game_state = v_state
  where id = v_room.id
  returning * into v_room;

  return v_room;
end;
$$;

create or replace function private.step_on_stone(p_room_id uuid, p_col int)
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
  if v_uid is null then
    raise exception 'Sign in required';
  end if;

  if p_col < 0 or p_col > 3 then
    raise exception 'Pick a stone between 1 and 4';
  end if;

  v_room := private.lock_room(p_room_id);

  if v_room.status <> 'PLAYING' then
    raise exception 'The match has not started';
  end if;

  if v_uid <> v_room.player_a_id and v_uid <> v_room.player_b_id then
    raise exception 'You are not in this room';
  end if;

  v_state := v_room.game_state;
  v_turn := v_state ->> 'turn';

  if v_turn = 'PLAYER_B_STEP' then
    if v_uid <> v_room.player_b_id then
      raise exception 'Wait — it is not your step';
    end if;

    v_target := private.next_row(
      'PLAYER_B',
      (v_state #>> '{player_b,position_row}')::int
    );

    select player_a_trap_row, player_a_trap_col
    into v_trap_row, v_trap_col
    from private.room_traps
    where room_id = v_room.id;

    if v_trap_col is null then
      raise exception 'The trap has not been set yet';
    end if;

    if v_trap_col = p_col then
      -- Hit: B resets, then B sets a trap for A (turn switches to the sunk player)
      v_state := jsonb_set(v_state, '{player_b,position_row}', '5'::jsonb);
      v_state := jsonb_set(v_state, '{player_b,position_col}', 'null'::jsonb);
      update private.room_traps
      set player_a_trap_row = null, player_a_trap_col = null
      where room_id = v_room.id;
      v_next_for_other := private.next_row(
        'PLAYER_A',
        (v_state #>> '{player_a,position_row}')::int
      );
      v_state := jsonb_set(v_state, '{turn}', '"PLAYER_B_TRAP"');
      v_state := jsonb_set(v_state, '{active_row}', to_jsonb(v_next_for_other));
      v_state := jsonb_set(
        v_state,
        '{last_action_msg}',
        to_jsonb(
          v_room.player_b_username
          || ' sank! Back to the south bank. Now '
          || v_room.player_b_username
          || ' hides a sinking stone for '
          || v_room.player_a_username
          || '...'
        )
      );
      v_state := jsonb_set(
        v_state,
        '{last_event}',
        jsonb_build_object('type', 'HIT', 'by', 'PLAYER_B', 'row', v_target, 'col', p_col)
      );
    else
      v_state := jsonb_set(v_state, '{player_b,position_row}', to_jsonb(v_target));
      v_state := jsonb_set(v_state, '{player_b,position_col}', to_jsonb(p_col));
      update private.room_traps
      set player_a_trap_row = null, player_a_trap_col = null
      where room_id = v_room.id;

      if v_target = 0 then
        v_state := jsonb_set(v_state, '{winner}', '"PLAYER_B"');
        v_state := jsonb_set(
          v_state,
          '{last_action_msg}',
          to_jsonb(v_room.player_b_username || ' reached the far bank and wins!')
        );
        v_state := jsonb_set(
          v_state,
          '{last_event}',
          jsonb_build_object('type', 'WIN', 'by', 'PLAYER_B', 'row', v_target, 'col', p_col)
        );
        update public.rooms
        set game_state = v_state, status = 'FINISHED'
        where id = v_room.id
        returning * into v_room;
        return v_room;
      end if;

      v_next_for_other := private.next_row(
        'PLAYER_A',
        (v_state #>> '{player_a,position_row}')::int
      );
      v_state := jsonb_set(v_state, '{turn}', '"PLAYER_B_TRAP"');
      v_state := jsonb_set(v_state, '{active_row}', to_jsonb(v_next_for_other));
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
        jsonb_build_object('type', 'SAFE', 'by', 'PLAYER_B', 'row', v_target, 'col', p_col)
      );
    end if;

  elsif v_turn = 'PLAYER_A_STEP' then
    if v_uid <> v_room.player_a_id then
      raise exception 'Wait — it is not your step';
    end if;

    v_target := private.next_row(
      'PLAYER_A',
      (v_state #>> '{player_a,position_row}')::int
    );

    select player_b_trap_row, player_b_trap_col
    into v_trap_row, v_trap_col
    from private.room_traps
    where room_id = v_room.id;

    if v_trap_col is null then
      raise exception 'The trap has not been set yet';
    end if;

    if v_trap_col = p_col then
      -- Hit: A resets, then A sets a trap for B (turn switches to the sunk player)
      v_state := jsonb_set(v_state, '{player_a,position_row}', '-1'::jsonb);
      v_state := jsonb_set(v_state, '{player_a,position_col}', 'null'::jsonb);
      update private.room_traps
      set player_b_trap_row = null, player_b_trap_col = null
      where room_id = v_room.id;
      v_next_for_other := private.next_row(
        'PLAYER_B',
        (v_state #>> '{player_b,position_row}')::int
      );
      v_state := jsonb_set(v_state, '{turn}', '"PLAYER_A_TRAP"');
      v_state := jsonb_set(v_state, '{active_row}', to_jsonb(v_next_for_other));
      v_state := jsonb_set(
        v_state,
        '{last_action_msg}',
        to_jsonb(
          v_room.player_a_username
          || ' sank! Back to the north bank. Now '
          || v_room.player_a_username
          || ' hides a sinking stone for '
          || v_room.player_b_username
          || '...'
        )
      );
      v_state := jsonb_set(
        v_state,
        '{last_event}',
        jsonb_build_object('type', 'HIT', 'by', 'PLAYER_A', 'row', v_target, 'col', p_col)
      );
    else
      v_state := jsonb_set(v_state, '{player_a,position_row}', to_jsonb(v_target));
      v_state := jsonb_set(v_state, '{player_a,position_col}', to_jsonb(p_col));
      update private.room_traps
      set player_b_trap_row = null, player_b_trap_col = null
      where room_id = v_room.id;

      if v_target = 4 then
        v_state := jsonb_set(v_state, '{winner}', '"PLAYER_A"');
        v_state := jsonb_set(
          v_state,
          '{last_action_msg}',
          to_jsonb(v_room.player_a_username || ' reached the far bank and wins!')
        );
        v_state := jsonb_set(
          v_state,
          '{last_event}',
          jsonb_build_object('type', 'WIN', 'by', 'PLAYER_A', 'row', v_target, 'col', p_col)
        );
        update public.rooms
        set game_state = v_state, status = 'FINISHED'
        where id = v_room.id
        returning * into v_room;
        return v_room;
      end if;

      v_next_for_other := private.next_row(
        'PLAYER_B',
        (v_state #>> '{player_b,position_row}')::int
      );
      v_state := jsonb_set(v_state, '{turn}', '"PLAYER_A_TRAP"');
      v_state := jsonb_set(v_state, '{active_row}', to_jsonb(v_next_for_other));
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
        jsonb_build_object('type', 'SAFE', 'by', 'PLAYER_A', 'row', v_target, 'col', p_col)
      );
    end if;
  else
    raise exception 'It is not time to step';
  end if;

  update public.rooms
  set game_state = v_state
  where id = v_room.id
  returning * into v_room;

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
  v_col int;
begin
  if v_uid is null then
    raise exception 'Sign in required';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_room.created_at < now() - interval '60 minutes' then
    raise exception 'This room expired after 60 minutes';
  end if;

  if v_uid = v_room.player_a_id then
    select player_a_trap_row, player_a_trap_col
    into v_row, v_col
    from private.room_traps
    where room_id = p_room_id;
  elsif v_uid = v_room.player_b_id then
    select player_b_trap_row, player_b_trap_col
    into v_row, v_col
    from private.room_traps
    where room_id = p_room_id;
  else
    raise exception 'You are not in this room';
  end if;

  if v_col is null then
    return 'null'::jsonb;
  end if;

  return jsonb_build_object('row', v_row, 'col', v_col);
end;
$$;

create or replace function public.create_room(p_username text)
returns public.rooms
language sql
security invoker
set search_path = ''
as $$
  select * from private.create_room(p_username);
$$;

create or replace function public.join_room(p_code text, p_username text)
returns public.rooms
language sql
security invoker
set search_path = ''
as $$
  select * from private.join_room(p_code, p_username);
$$;

create or replace function public.place_trap(p_room_id uuid, p_col int)
returns public.rooms
language sql
security invoker
set search_path = ''
as $$
  select * from private.place_trap(p_room_id, p_col);
$$;

create or replace function public.step_on_stone(p_room_id uuid, p_col int)
returns public.rooms
language sql
security invoker
set search_path = ''
as $$
  select * from private.step_on_stone(p_room_id, p_col);
$$;

create or replace function public.get_my_trap(p_room_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.get_my_trap(p_room_id);
$$;

grant usage on schema private to authenticated;
grant execute on function private.create_room(text) to authenticated;
grant execute on function private.join_room(text, text) to authenticated;
grant execute on function private.place_trap(uuid, int) to authenticated;
grant execute on function private.step_on_stone(uuid, int) to authenticated;
grant execute on function private.get_my_trap(uuid) to authenticated;

revoke all on function public.create_room(text) from public, anon;
revoke all on function public.join_room(text, text) from public, anon;
revoke all on function public.place_trap(uuid, int) from public, anon;
revoke all on function public.step_on_stone(uuid, int) from public, anon;
revoke all on function public.get_my_trap(uuid) from public, anon;

grant execute on function public.create_room(text) to authenticated;
grant execute on function public.join_room(text, text) to authenticated;
grant execute on function public.place_trap(uuid, int) to authenticated;
grant execute on function public.step_on_stone(uuid, int) to authenticated;
grant execute on function public.get_my_trap(uuid) to authenticated;
