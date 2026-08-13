export type RoomStatus = "WAITING" | "PLAYING" | "FINISHED";

export type PlayerRole = "player_1" | "player_2";

export type Cell = { r: number; c: number };

export type LastMove = {
  by: PlayerRole;
  from: Cell;
  to: Cell;
  distance: number;
};

export type GameState = {
  current_turn: PlayerRole;
  pawn_position: Cell;
  destroyed_tiles: Cell[];
  winner: PlayerRole | null;
  last_move: LastMove | null;
};

export type GridLockRoom = {
  id: string;
  code: string;
  player_1_id: string;
  player_2_id: string | null;
  player_1_username: string;
  player_2_username: string | null;
  status: RoomStatus;
  game_state: GameState;
  created_at: string;
};

export const GRID_SIZE = 6;
