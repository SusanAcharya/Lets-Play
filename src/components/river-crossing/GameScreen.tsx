"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { GameState, PlayerRole, Room, SecretTrap } from "@/lib/game/types";
import { StoneTile } from "./StoneTile";
import {
  CharacterGold,
  CharacterTeal,
  DirectionArrow,
  StepIcon,
  TrapIcon,
  initialsFrom,
} from "./PlayerToken";

const COLS = [0, 1, 2, 3];
const ROWS = [0, 1, 2, 3, 4];

function isTrapTurn(turn: GameState["turn"], role: PlayerRole) {
  return (
    (turn === "PLAYER_A_TRAP" && role === "player_a") ||
    (turn === "PLAYER_B_TRAP" && role === "player_b")
  );
}

function isStepTurn(turn: GameState["turn"], role: PlayerRole) {
  return (
    (turn === "PLAYER_A_STEP" && role === "player_a") ||
    (turn === "PLAYER_B_STEP" && role === "player_b")
  );
}

function tokenOnStone(
  state: GameState,
  row: number,
  col: number,
): "A" | "B" | "AB" | null {
  const a =
    state.player_a.position_row === row && state.player_a.position_col === col;
  const b =
    state.player_b.position_row === row && state.player_b.position_col === col;
  if (a && b) return "AB";
  if (a) return "A";
  if (b) return "B";
  return null;
}

function progressFor(row: number, role: "A" | "B") {
  if (role === "A") {
    if (row < 0) return 0;
    return Math.min(5, row + 1);
  }
  if (row > 4) return 0;
  return Math.min(5, 5 - row);
}

export function GameScreen({
  room,
  role,
  myTrap,
  selectedCol,
  busy,
  splash,
  copied,
  error,
  onSelect,
  onConfirm,
  onCopy,
  onLeave,
  onPlayAgain,
}: {
  room: Room;
  role: PlayerRole;
  myTrap: SecretTrap | null;
  selectedCol: number | null;
  busy: boolean;
  splash: boolean;
  copied: boolean;
  error: string | null;
  onSelect: (col: number) => void;
  onConfirm: () => void;
  onCopy: () => void;
  onLeave: () => void;
  onPlayAgain: () => void;
}) {
  const state = room.game_state;
  const trapTurn = isTrapTurn(state.turn, role);
  const stepTurn = isStepTurn(state.turn, role);
  const canAct = (trapTurn || stepTurn) && !state.winner && !busy;
  const mode = trapTurn ? "trap" : stepTurn ? "step" : "idle";
  const you =
    role === "player_a" ? room.player_a_username : room.player_b_username;
  const rival =
    role === "player_a" ? room.player_b_username : room.player_a_username;
  const aOnBank = state.player_a.position_row === -1;
  const bOnBank = state.player_b.position_row === 5;
  const aProgress = progressFor(state.player_a.position_row, "A");
  const bProgress = progressFor(state.player_b.position_row, "B");
  const lastHitCol =
    state.last_event?.type === "HIT" ? state.last_event.col : null;
  const lastHitRow =
    state.last_event?.type === "HIT" ? state.last_event.row : null;

  let phaseTitle = "Watch the current";
  let phaseHint = state.last_action_msg;
  let cta = "Waiting for the other bank...";
  let phaseIcon: ReactNode = null;

  if (state.winner) {
    const youWin =
      (state.winner === "PLAYER_A" && role === "player_a") ||
      (state.winner === "PLAYER_B" && role === "player_b");
    phaseTitle = youWin ? "Far bank reached!" : "Washed away";
    phaseHint = state.last_action_msg;
    cta = youWin ? "You win" : "Rival wins";
  } else if (trapTurn) {
    phaseTitle = "Hide a sinking stone";
    phaseHint = `Pick one glowing stone on row ${(state.active_row ?? 0) + 1}. Only you can see it.`;
    cta = selectedCol === null ? "Pick a stone to sink" : "Confirm trap";
    phaseIcon = <TrapIcon size={22} />;
  } else if (stepTurn) {
    phaseTitle = "Choose your footing";
    phaseHint = `Step onto one stone in row ${(state.active_row ?? 0) + 1}. Three are safe.`;
    cta = selectedCol === null ? "Pick a stone to step on" : "Confirm step";
    phaseIcon = <StepIcon size={22} />;
  } else if (state.turn === "PLAYER_A_TRAP" || state.turn === "PLAYER_B_TRAP") {
    phaseTitle = "Rival is hiding a trap";
    phaseHint = state.last_action_msg;
    phaseIcon = <TrapIcon size={22} />;
  } else {
    phaseTitle = "Rival is stepping";
    phaseHint = state.last_action_msg;
    phaseIcon = <StepIcon size={22} />;
  }

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-lg flex-col px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.55rem,env(safe-area-inset-top))] sm:px-4">
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onLeave}
          className="rounded-full border border-white/15 bg-black/30 px-3 py-1.5 text-xs font-medium text-white/80 backdrop-blur"
        >
          Leave
        </button>
        <div className="text-center">
          <p className="font-display text-base leading-none text-white sm:text-lg">
            Sinking Stones
          </p>
          <button
            type="button"
            onClick={onCopy}
            className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold tracking-[0.2em] text-amber-200/90"
          >
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {copied ? "COPIED" : room.code}
          </button>
        </div>
        <span
          className={`rounded-full px-2.5 py-1.5 text-[11px] font-bold ${
            role === "player_a"
              ? "bg-amber-300 text-amber-950"
              : "bg-teal-300 text-teal-950"
          }`}
        >
          {role === "player_a" ? "Gold" : "Teal"}
        </span>
      </header>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <PlayerCard
          name={you ?? "You"}
          label="You"
          tone={role === "player_a" ? "gold" : "teal"}
          progress={role === "player_a" ? aProgress : bProgress}
          active={canAct}
          direction={role === "player_a" ? "down" : "up"}
        />
        <PlayerCard
          name={rival ?? "Waiting…"}
          label="Rival"
          tone={role === "player_a" ? "teal" : "gold"}
          progress={role === "player_a" ? bProgress : aProgress}
          active={!canAct && !state.winner}
          direction={role === "player_a" ? "up" : "down"}
        />
      </div>

      <motion.div
        key={phaseTitle + state.turn}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-3 rounded-2xl border border-white/10 bg-black/35 px-3.5 py-3 backdrop-blur-md"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10">
            {phaseIcon ?? (
              <span className="text-lg" aria-hidden>
                🌊
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-200/80">
                  {canAct
                    ? "Your turn"
                    : state.winner
                      ? "Match over"
                      : "Their turn"}
                </p>
                <p className="font-display mt-0.5 text-lg leading-tight text-white">
                  {phaseTitle}
                </p>
              </div>
              {!state.winner ? (
                <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white/70">
                  Row {(state.active_row ?? 0) + 1}/5
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm leading-snug text-teal-50/75">{phaseHint}</p>
          </div>
        </div>
        {error ? <p className="mt-2 text-sm text-orange-300">{error}</p> : null}
      </motion.div>

      <div className="relative mt-3 flex flex-1 flex-col justify-center">
        <div className="river-board">
          <div className="water-shimmer" />
          <div className="water-ripples" aria-hidden />

          <RiverBank
            side="top"
            name={room.player_a_username}
            active={aOnBank}
            token={
              aOnBank ? (
                <CharacterGold layoutId="token-gold" size={48} />
              ) : null
            }
          />

          <div className="relative my-2.5 flex flex-col gap-2 sm:gap-2.5">
            {ROWS.map((row) => {
              const active = state.active_row === row && !state.winner;
              return (
                <div
                  key={row}
                  className="relative grid grid-cols-[1.15rem_1fr] items-center gap-1.5 sm:grid-cols-[1.4rem_1fr] sm:gap-2"
                >
                  <span
                    className={`flex flex-col items-center text-center text-[9px] font-bold ${
                      active ? "text-amber-200" : "text-white/30"
                    }`}
                  >
                    {row + 1}
                    {active ? (
                      <span className="mt-0.5 h-1 w-1 rounded-full bg-amber-300" />
                    ) : null}
                  </span>
                  <div
                    className={`grid grid-cols-4 gap-1.5 sm:gap-2 ${
                      active ? "row-active-lane" : ""
                    }`}
                  >
                    {COLS.map((col) => {
                      const selected = canAct && active && selectedCol === col;
                      const secret =
                        !!myTrap &&
                        myTrap.row === row &&
                        myTrap.col === col &&
                        !trapTurn;
                      const occupant = tokenOnStone(state, row, col);
                      const justSank =
                        splash && lastHitRow === row && lastHitCol === col;
                      return (
                        <div key={`${row}-${col}`} className="relative">
                          <StoneTile
                            row={row}
                            col={col}
                            active={active}
                            selectable={canAct && active}
                            selected={selected}
                            mode={mode}
                            secretTrap={secret}
                            occupant={occupant}
                            onSelect={onSelect}
                          />
                          {justSank ? (
                            <span className="sink-burst" aria-hidden />
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <RiverBank
            side="bottom"
            name={room.player_b_username ?? "Player B"}
            active={bOnBank}
            token={
              bOnBank ? (
                <CharacterTeal layoutId="token-teal" size={48} />
              ) : null
            }
          />

          <AnimatePresence>
            {splash ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="splash-burst absolute inset-0 z-20 grid place-items-center"
              >
                <span className="ripple h-28 w-28" />
                <span
                  className="ripple h-28 w-28"
                  style={{ animationDelay: "0.12s" }}
                />
                <span
                  className="ripple h-28 w-28"
                  style={{ animationDelay: "0.24s" }}
                />
                <motion.div
                  initial={{ scale: 0.7, y: 16 }}
                  animate={{ scale: 1, y: 0 }}
                  className="relative z-10 rounded-2xl border border-sky-100/30 bg-sky-950/70 px-5 py-3.5 text-center shadow-xl backdrop-blur-md"
                >
                  <p className="text-2xl" aria-hidden>
                    💥🌊
                  </p>
                  <p className="font-display mt-1 text-lg text-sky-50">
                    Splash!
                  </p>
                  <p className="text-xs text-sky-100/80">
                    Washed back — your turn to set a trap
                  </p>
                </motion.div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-3 pb-1">
        {state.winner ? (
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full rounded-2xl bg-amber-300 px-4 py-3.5 text-sm font-bold text-amber-950 shadow-lg shadow-amber-900/20"
          >
            Play again
          </button>
        ) : (
          <button
            type="button"
            disabled={!canAct || selectedCol === null || busy}
            onClick={onConfirm}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-bold shadow-lg transition disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/35 disabled:shadow-none ${
              mode === "trap"
                ? "bg-orange-400 text-orange-950 shadow-orange-900/25"
                : "bg-amber-300 text-amber-950 shadow-amber-900/20"
            }`}
          >
            {busy ? (
              "Sending..."
            ) : (
              <>
                {mode === "trap" ? <TrapIcon size={18} /> : null}
                {mode === "step" ? <StepIcon size={18} /> : null}
                {cta}
              </>
            )}
          </button>
        )}
        {canAct && selectedCol === null ? (
          <p className="mt-2 text-center text-[11px] text-white/45">
            Tap a glowing stone in the highlighted row
          </p>
        ) : null}
      </div>
    </div>
  );
}

function PlayerCard({
  name,
  label,
  tone,
  progress,
  active,
  direction,
}: {
  name: string;
  label: string;
  tone: "gold" | "teal";
  progress: number;
  active: boolean;
  direction: "up" | "down";
}) {
  return (
    <div
      className={`rounded-2xl border px-2.5 py-2 ${
        active ? "border-white/30 bg-white/12 shadow-lg shadow-black/20" : "border-white/10 bg-black/25"
      }`}
    >
      <div className="flex items-center gap-2">
        {tone === "gold" ? (
          <CharacterGold size={34} bounce={active} />
        ) : (
          <CharacterTeal size={34} bounce={active} />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/45">
              {label}
            </p>
            <DirectionArrow direction={direction} />
          </div>
          <p className="truncate text-sm font-semibold text-white">{name}</p>
          <p className="text-[10px] text-white/40">
            {initialsFrom(name)} · {progress}/5 rows
          </p>
        </div>
      </div>
      <div className="mt-2 flex gap-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full ${
              i < progress
                ? tone === "gold"
                  ? "bg-amber-300"
                  : "bg-teal-300"
                : "bg-white/12"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

function RiverBank({
  side,
  name,
  active,
  token,
}: {
  side: "top" | "bottom";
  name: string;
  active: boolean;
  token: ReactNode;
}) {
  return (
    <div
      className={`bank ${side === "top" ? "bank-top" : "bank-bottom"} ${
        active ? "bank-active" : "bank-idle"
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-black/20 text-sm" aria-hidden>
          {side === "top" ? "🌲" : "🌿"}
        </span>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/55">
            {side === "top" ? "North bank" : "South bank"}
          </p>
          <p className="text-xs font-semibold text-white/90">
            {name}
            {active ? " · waiting here" : " · crossing"}
          </p>
        </div>
      </div>
      <div className="flex min-h-12 min-w-12 items-center justify-center">
        {token}
        {!token && active ? (
          <span className="text-[10px] text-white/35">empty</span>
        ) : null}
      </div>
    </div>
  );
}
