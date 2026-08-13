import { getSupabase } from "@/lib/supabase/client";
import type { GridLockRoom } from "./types";

function rpcError(error: { message: string } | null): never {
  throw new Error(error?.message ?? "Something went wrong");
}

function asRoom(data: unknown): GridLockRoom {
  if (Array.isArray(data)) {
    const room = data[0];
    if (!room) {
      throw new Error("Room was not returned");
    }
    return room as GridLockRoom;
  }
  return data as GridLockRoom;
}

export async function createRoom(username: string): Promise<GridLockRoom> {
  const supabase = getSupabase();
  const { data, error } = await supabase.rpc("create_gridlock_room", {
    p_username: username,
  });
  if (error || !data) rpcError(error);
  return asRoom(data);
}

export async function joinRoom(
  code: string,
  username: string,
): Promise<GridLockRoom> {
  const supabase = getSupabase();
  const { data, error } = await supabase.rpc("join_gridlock_room", {
    p_code: code,
    p_username: username,
  });
  if (error || !data) rpcError(error);
  return asRoom(data);
}

export async function fetchRoom(
  roomId: string,
): Promise<GridLockRoom | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("gridlock_rooms")
    .select("*")
    .eq("id", roomId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return (data as GridLockRoom | null) ?? null;
}

export async function movePawn(
  roomId: string,
  row: number,
  col: number,
): Promise<GridLockRoom> {
  const supabase = getSupabase();
  const { data, error } = await supabase.rpc("gridlock_move", {
    p_room_id: roomId,
    p_row: row,
    p_col: col,
  });
  if (error || !data) rpcError(error);
  return asRoom(data);
}
