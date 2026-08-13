-- Grid Lock: shared-pawn grid game with burned tiles.

create table public.gridlock_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  player_1_id uuid not null references auth.users (id) on delete cascade,
  player_2_id uuid references auth.users (id) on delete set null,
  player_1_username text not null,
  player_2_username text,
  status text not null default 'WAITING'
    check (status in ('WAITING', 'PLAYING', 'FINISHED')),
  game_state jsonb not null,
  created_at timestamptz not null default now(),
  constraint gridlock_rooms_code_format check (code ~ '^[A-Z0-9]{6}$'),
  constraint gridlock_rooms_distinct_players check (
    player_2_id is null or player_1_id <> player_2_id
  )
);

create index gridlock_rooms_player_1_id_idx on public.gridlock_rooms (player_1_id);
create index gridlock_rooms_player_2_id_idx on public.gridlock_rooms (player_2_id);
create index gridlock_rooms_created_at_idx on public.gridlock_rooms (created_at);

alter table public.gridlock_rooms enable row level security;
alter table public.gridlock_rooms replica identity full;

revoke insert, update, delete on public.gridlock_rooms from anon, authenticated;
grant select on public.gridlock_rooms to authenticated;

create policy "players can read their unexpired gridlock rooms"
on public.gridlock_rooms
for select
to authenticated
using (
  (auth.uid() = player_1_id or auth.uid() = player_2_id)
  and created_at > now() - interval '60 minutes'
);

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'gridlock_rooms'
  ) then
    execute 'alter publication supabase_realtime add table public.gridlock_rooms';
  end if;
end;
$$;

create or replace function private.generate_gridlock_room_code()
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
    exit when not exists (
      select 1 from public.gridlock_rooms r where r.code = v_code
    );
  end loop;
  return v_code;
end;
$$;

create or replace function private.gridlock_initial_state()
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'current_turn', 'player_1',
    'pawn_position', jsonb_build_object('r', 0, 'c', 0),
    'destroyed_tiles', '[]'::jsonb,
    'winner', null,
    'last_move', null
  );
$$;

create or replace function private.lock_gridlock_room(p_room_id uuid)
returns public.gridlock_rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.gridlock_rooms;
begin
  select * into v_room
  from public.gridlock_rooms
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

create or replace function private.gridlock_tile_destroyed(
  p_tiles jsonb,
  p_r int,
  p_c int
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select exists (
    select 1
    from jsonb_array_elements(coalesce(p_tiles, '[]'::jsonb)) as t
    where (t ->> 'r')::int = p_r
      and (t ->> 'c')::int = p_c
  );
$$;

create or replace function private.gridlock_path_clear(
  p_from_r int,
  p_from_c int,
  p_to_r int,
  p_to_c int,
  p_tiles jsonb
)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_dr int;
  v_dc int;
  v_dist int;
  v_step int;
  v_r int;
  v_c int;
begin
  if p_to_r < 0 or p_to_r > 3 or p_to_c < 0 or p_to_c > 3 then
    return false;
  end if;

  if p_from_r = p_to_r and p_from_c = p_to_c then
    return false;
  end if;

  if p_from_r <> p_to_r and p_from_c <> p_to_c then
    return false;
  end if;

  v_dr := sign(p_to_r - p_from_r)::int;
  v_dc := sign(p_to_c - p_from_c)::int;
  v_dist := greatest(abs(p_to_r - p_from_r), abs(p_to_c - p_from_c));

  if v_dist < 1 or v_dist > 3 then
    return false;
  end if;

  for v_step in 1..v_dist loop
    v_r := p_from_r + v_dr * v_step;
    v_c := p_from_c + v_dc * v_step;
    if private.gridlock_tile_destroyed(p_tiles, v_r, v_c) then
      return false;
    end if;
  end loop;

  return true;
end;
$$;

create or replace function private.gridlock_has_moves(
  p_r int,
  p_c int,
  p_tiles jsonb
)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_dirs int[][] := array[[-1,0],[1,0],[0,-1],[0,1]];
  v_d int;
  v_dist int;
begin
  for v_d in 1..4 loop
    for v_dist in 1..3 loop
      if private.gridlock_path_clear(
        p_r,
        p_c,
        p_r + v_dirs[v_d][1] * v_dist,
        p_c + v_dirs[v_d][2] * v_dist,
        p_tiles
      ) then
        return true;
      end if;
    end loop;
  end loop;
  return false;
end;
$$;

create or replace function private.create_gridlock_room(p_username text)
returns public.gridlock_rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_username text;
  v_room public.gridlock_rooms;
begin
  if v_uid is null then
    raise exception 'Sign in required';
  end if;

  v_username := private.normalize_username(p_username);

  insert into public.gridlock_rooms (
    code,
    player_1_id,
    player_1_username,
    status,
    game_state
  )
  values (
    private.generate_gridlock_room_code(),
    v_uid,
    v_username,
    'WAITING',
    private.gridlock_initial_state()
  )
  returning * into v_room;

  return v_room;
end;
$$;

create or replace function private.join_gridlock_room(
  p_code text,
  p_username text
)
returns public.gridlock_rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_username text;
  v_code text;
  v_room public.gridlock_rooms;
begin
  if v_uid is null then
    raise exception 'Sign in required';
  end if;

  v_username := private.normalize_username(p_username);
  v_code := upper(trim(p_code));

  select * into v_room
  from public.gridlock_rooms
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

  if v_room.player_2_id is not null then
    raise exception 'This room is already full';
  end if;

  if v_room.player_1_id = v_uid then
    raise exception 'You cannot join your own room';
  end if;

  update public.gridlock_rooms
  set
    player_2_id = v_uid,
    player_2_username = v_username,
    status = 'PLAYING',
    game_state = private.gridlock_initial_state()
  where id = v_room.id
  returning * into v_room;

  return v_room;
end;
$$;

create or replace function private.gridlock_move(
  p_room_id uuid,
  p_row int,
  p_col int
)
returns public.gridlock_rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.gridlock_rooms;
  v_state jsonb;
  v_turn text;
  v_role text;
  v_from_r int;
  v_from_c int;
  v_tiles jsonb;
  v_next_turn text;
  v_dist int;
begin
  if v_uid is null then
    raise exception 'Sign in required';
  end if;

  if p_row < 0 or p_row > 3 or p_col < 0 or p_col > 3 then
    raise exception 'Destination is off the board';
  end if;

  v_room := private.lock_gridlock_room(p_room_id);

  if v_room.status <> 'PLAYING' then
    raise exception 'The match has not started';
  end if;

  if v_uid = v_room.player_1_id then
    v_role := 'player_1';
  elsif v_uid = v_room.player_2_id then
    v_role := 'player_2';
  else
    raise exception 'You are not in this room';
  end if;

  v_state := v_room.game_state;

  if v_state ->> 'winner' is not null then
    raise exception 'This match is already finished';
  end if;

  v_turn := v_state ->> 'current_turn';
  if v_turn is distinct from v_role then
    raise exception 'Wait — it is not your turn';
  end if;

  v_from_r := (v_state #>> '{pawn_position,r}')::int;
  v_from_c := (v_state #>> '{pawn_position,c}')::int;
  v_tiles := coalesce(v_state -> 'destroyed_tiles', '[]'::jsonb);

  if not private.gridlock_has_moves(v_from_r, v_from_c, v_tiles) then
    v_next_turn := case when v_role = 'player_1' then 'player_2' else 'player_1' end;
    v_state := jsonb_set(v_state, '{winner}', to_jsonb(v_next_turn));
    update public.gridlock_rooms
    set status = 'FINISHED', game_state = v_state
    where id = v_room.id
    returning * into v_room;
    return v_room;
  end if;

  if not private.gridlock_path_clear(v_from_r, v_from_c, p_row, p_col, v_tiles) then
    raise exception 'That move is not legal';
  end if;

  v_dist := greatest(abs(p_row - v_from_r), abs(p_col - v_from_c));

  -- Burn the cell the pawn just left.
  v_tiles := v_tiles || jsonb_build_array(
    jsonb_build_object('r', v_from_r, 'c', v_from_c)
  );

  v_next_turn := case when v_role = 'player_1' then 'player_2' else 'player_1' end;

  v_state := jsonb_set(v_state, '{pawn_position}', jsonb_build_object('r', p_row, 'c', p_col));
  v_state := jsonb_set(v_state, '{destroyed_tiles}', v_tiles);
  v_state := jsonb_set(v_state, '{current_turn}', to_jsonb(v_next_turn));
  v_state := jsonb_set(
    v_state,
    '{last_move}',
    jsonb_build_object(
      'by', v_role,
      'from', jsonb_build_object('r', v_from_r, 'c', v_from_c),
      'to', jsonb_build_object('r', p_row, 'c', p_col),
      'distance', v_dist
    )
  );

  if not private.gridlock_has_moves(p_row, p_col, v_tiles) then
    v_state := jsonb_set(v_state, '{winner}', to_jsonb(v_role));
    update public.gridlock_rooms
    set status = 'FINISHED', game_state = v_state
    where id = v_room.id
    returning * into v_room;
    return v_room;
  end if;

  update public.gridlock_rooms
  set game_state = v_state
  where id = v_room.id
  returning * into v_room;

  return v_room;
end;
$$;

create or replace function public.create_gridlock_room(p_username text)
returns public.gridlock_rooms
language plpgsql
security definer
set search_path = ''
as $$
begin
  return private.create_gridlock_room(p_username);
end;
$$;

create or replace function public.join_gridlock_room(
  p_code text,
  p_username text
)
returns public.gridlock_rooms
language plpgsql
security definer
set search_path = ''
as $$
begin
  return private.join_gridlock_room(p_code, p_username);
end;
$$;

create or replace function public.gridlock_move(
  p_room_id uuid,
  p_row int,
  p_col int
)
returns public.gridlock_rooms
language plpgsql
security definer
set search_path = ''
as $$
begin
  return private.gridlock_move(p_room_id, p_row, p_col);
end;
$$;

revoke all on function public.create_gridlock_room(text) from public, anon;
revoke all on function public.join_gridlock_room(text, text) from public, anon;
revoke all on function public.gridlock_move(uuid, int, int) from public, anon;

grant execute on function public.create_gridlock_room(text) to authenticated;
grant execute on function public.join_gridlock_room(text, text) to authenticated;
grant execute on function public.gridlock_move(uuid, int, int) to authenticated;
