import { getSupabase } from "@/lib/supabase/client";
import type { Room, SecretTrap } from "./types";

function rpcError(error: { message: string } | null): never {
  throw new Error(error?.message ?? "Something went wrong");
}

function asRoom(data: unknown): Room {
  if (Array.isArray(data)) {
    const room = data[0];
    if (!room) {
      throw new Error("Room was not returned");
    }
    return room as Room;
  }
  return data as Room;
}

export async function createRoom(username: string): Promise<Room> {
  const supabase = getSupabase();
  const { data, error } = await supabase.rpc("create_room", {
    p_username: username,
  });
  if (error || !data) rpcError(error);
  return asRoom(data);
}

export async function joinRoom(code: string, username: string): Promise<Room> {
  const supabase = getSupabase();
  const { data, error } = await supabase.rpc("join_room", {
    p_code: code,
    p_username: username,
  });
  if (error || !data) rpcError(error);
  return asRoom(data);
}

export async function fetchRoom(roomId: string): Promise<Room | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("id", roomId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return (data as Room | null) ?? null;
}

export async function placeTrap(
  roomId: string,
  rows: number[],
): Promise<Room> {
  const supabase = getSupabase();
  const { data, error } = await supabase.rpc("place_trap", {
    p_room_id: roomId,
    p_rows: rows,
  });
  if (error || !data) rpcError(error);
  return asRoom(data);
}

export async function stepOnStone(roomId: string, row: number): Promise<Room> {
  const supabase = getSupabase();
  const { data, error } = await supabase.rpc("step_on_stone", {
    p_room_id: roomId,
    p_row: row,
  });
  if (error || !data) rpcError(error);
  return asRoom(data);
}

export async function fetchMyTrap(roomId: string): Promise<SecretTrap[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase.rpc("get_my_trap", {
    p_room_id: roomId,
  });
  if (error) rpcError(error);
  if (!data) return [];
  if (Array.isArray(data)) return data as SecretTrap[];
  // Legacy single-object shape
  if (typeof data === "object" && data !== null && "row" in data) {
    return [data as SecretTrap];
  }
  return [];
}
