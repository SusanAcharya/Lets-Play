import type { PlayerRole } from "./types";

const PREFIX = "gridlock_";

const KEYS = {
  playerId: `${PREFIX}player_id`,
  username: `${PREFIX}username`,
  roomCode: `${PREFIX}room_code`,
  role: `${PREFIX}role`,
  roomId: `${PREFIX}room_id`,
} as const;

export type StoredSession = {
  player_id: string;
  username: string;
  room_code: string;
  role: PlayerRole;
  room_id: string;
};

export function saveSession(session: StoredSession) {
  localStorage.setItem(KEYS.playerId, session.player_id);
  localStorage.setItem(KEYS.username, session.username);
  localStorage.setItem(KEYS.roomCode, session.room_code);
  localStorage.setItem(KEYS.role, session.role);
  localStorage.setItem(KEYS.roomId, session.room_id);
}

export function loadSession(): StoredSession | null {
  if (typeof window === "undefined") return null;

  const player_id = localStorage.getItem(KEYS.playerId);
  const username = localStorage.getItem(KEYS.username);
  const room_code = localStorage.getItem(KEYS.roomCode);
  const role = localStorage.getItem(KEYS.role) as PlayerRole | null;
  const room_id = localStorage.getItem(KEYS.roomId);

  if (!player_id || !username || !room_code || !role || !room_id) {
    return null;
  }

  if (role !== "player_1" && role !== "player_2") {
    return null;
  }

  return { player_id, username, room_code, role, room_id };
}

export function clearSession() {
  localStorage.removeItem(KEYS.playerId);
  localStorage.removeItem(KEYS.username);
  localStorage.removeItem(KEYS.roomCode);
  localStorage.removeItem(KEYS.role);
  localStorage.removeItem(KEYS.roomId);
}
