export type RoomStatus = "WAITING" | "PLAYING" | "FINISHED";

export type Turn =
  | "PLAYER_A_TRAP"
  | "PLAYER_B_STEP"
  | "PLAYER_B_TRAP"
  | "PLAYER_A_STEP";

export type PlayerRole = "player_a" | "player_b";

export type LastEvent = {
  type: "WAIT" | "TRAP_SET" | "HIT" | "SAFE" | "WIN";
  by?: "PLAYER_A" | "PLAYER_B";
  row?: number;
  col?: number;
};

export type PlayerState = {
  position_row: number;
  position_col: number | null;
};

export type GameState = {
  turn: Turn;
  active_row: number;
  player_a: PlayerState;
  player_b: PlayerState;
  winner: "PLAYER_A" | "PLAYER_B" | null;
  last_action_msg: string;
  last_event: LastEvent | null;
};

export type Room = {
  id: string;
  code: string;
  player_a_id: string;
  player_b_id: string | null;
  player_a_username: string;
  player_b_username: string | null;
  status: RoomStatus;
  game_state: GameState;
  created_at: string;
};

export type SecretTrap = {
  row: number;
  col: number;
};
