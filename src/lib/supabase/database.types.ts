export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.15";
  };
  public: {
    Tables: {
      rooms: {
        Row: {
          code: string;
          created_at: string;
          game_state: Json;
          id: string;
          player_a_id: string;
          player_a_username: string;
          player_b_id: string | null;
          player_b_username: string | null;
          status: string;
        };
        Insert: {
          code: string;
          created_at?: string;
          game_state: Json;
          id?: string;
          player_a_id: string;
          player_a_username: string;
          player_b_id?: string | null;
          player_b_username?: string | null;
          status?: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          game_state?: Json;
          id?: string;
          player_a_id?: string;
          player_a_username?: string;
          player_b_id?: string | null;
          player_b_username?: string | null;
          status?: string;
        };
        Relationships: [];
      };
      gridlock_rooms: {
        Row: {
          code: string;
          created_at: string;
          game_state: Json;
          id: string;
          player_1_id: string;
          player_1_username: string;
          player_2_id: string | null;
          player_2_username: string | null;
          status: string;
        };
        Insert: {
          code: string;
          created_at?: string;
          game_state: Json;
          id?: string;
          player_1_id: string;
          player_1_username: string;
          player_2_id?: string | null;
          player_2_username?: string | null;
          status?: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          game_state?: Json;
          id?: string;
          player_1_id?: string;
          player_1_username?: string;
          player_2_id?: string | null;
          player_2_username?: string | null;
          status?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      create_room: {
        Args: { p_username: string };
        Returns: Database["public"]["Tables"]["rooms"]["Row"];
      };
      get_my_trap: { Args: { p_room_id: string }; Returns: Json };
      join_room: {
        Args: { p_code: string; p_username: string };
        Returns: Database["public"]["Tables"]["rooms"]["Row"];
      };
      place_trap: {
        Args: { p_rows: number[]; p_room_id: string };
        Returns: Database["public"]["Tables"]["rooms"]["Row"];
      };
      step_on_stone: {
        Args: { p_row: number; p_room_id: string };
        Returns: Database["public"]["Tables"]["rooms"]["Row"];
      };
      create_gridlock_room: {
        Args: { p_username: string };
        Returns: Database["public"]["Tables"]["gridlock_rooms"]["Row"];
      };
      join_gridlock_room: {
        Args: { p_code: string; p_username: string };
        Returns: Database["public"]["Tables"]["gridlock_rooms"]["Row"];
      };
      gridlock_move: {
        Args: { p_room_id: string; p_row: number; p_col: number };
        Returns: Database["public"]["Tables"]["gridlock_rooms"]["Row"];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
