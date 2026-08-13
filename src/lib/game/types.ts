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
  count?: number;
};

export type PlayerState = {
  /** -1 west bank, 0-4 river, 5 unused for A */
  position_col: number;
  position_row: number | null;
};

export type GameState = {
  turn: Turn;
  /** Column the current trap/step targets (0-4) */
  active_col: number;
  /** How many sinking stones the trapper must / has set (1 or 2) */
  pending_trap_count?: number;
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

/** When the rival is one column from winning, trapper must sink exactly 2. */
export function requiredTrapCount(
  state: GameState,
  role: PlayerRole,
): number {
  if (role === "player_a") {
    return state.player_b.position_col === 1 ? 2 : 1;
  }
  return state.player_a.position_col === 3 ? 2 : 1;
}

export function rivalMustDoubleTrap(
  state: GameState,
  role: PlayerRole,
): boolean {
  if (role === "player_a") {
    return state.player_a.position_col === 3;
  }
  return state.player_b.position_col === 1;
}
