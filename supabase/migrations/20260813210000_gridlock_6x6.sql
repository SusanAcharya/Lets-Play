-- Grid Lock: expand board from 4x4 to 6x6 (indices 0..5).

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
  if p_to_r < 0 or p_to_r > 5 or p_to_c < 0 or p_to_c > 5 then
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

  if p_row < 0 or p_row > 5 or p_col < 0 or p_col > 5 then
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
