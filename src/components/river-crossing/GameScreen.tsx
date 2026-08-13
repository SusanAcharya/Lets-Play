"use client";

import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  requiredTrapCount,
  rivalMustDoubleTrap,
  type GameState,
  type PlayerRole,
  type Room,
  type SecretTrap,
} from "@/lib/game/types";
import { playSfx, unlockAudio } from "@/lib/game/sfx";
import { StoneTile } from "./StoneTile";
import {
  CharacterGold,
  CharacterTeal,
  DirectionArrow,
  StepIcon,
  TrapIcon,
  initialsFrom,
} from "./PlayerToken";

const COLS = [0, 1, 2, 3, 4];
const ROWS = [0, 1, 2, 3];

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
    state.player_a.position_col === col && state.player_a.position_row === row;
  const b =
    state.player_b.position_col === col && state.player_b.position_row === row;
  if (a && b) return "AB";
  if (a) return "A";
  if (b) return "B";
  return null;
}

function progressFor(col: number, role: "A" | "B") {
  if (role === "A") {
    if (col < 0) return 0;
    return Math.min(5, col + 1);
  }
  if (col > 4) return 0;
  return Math.min(5, 5 - col);
}

export function GameScreen({
  room,
  role,
  myTraps,
  selectedRows,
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
  myTraps: SecretTrap[];
  selectedRows: number[];
  busy: boolean;
  splash: boolean;
  copied: boolean;
  error: string | null;
  onSelect: (row: number) => void;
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
  const trapNeed = trapTurn ? requiredTrapCount(state, role) : 1;
  const pendingCount = state.pending_trap_count ?? 1;
  const you =
    role === "player_a" ? room.player_a_username : room.player_b_username;
  const rival =
    role === "player_a" ? room.player_b_username : room.player_a_username;
  const aOnBank = state.player_a.position_col === -1;
  const bOnBank = state.player_b.position_col === 5;
  const aProgress = progressFor(state.player_a.position_col, "A");
  const bProgress = progressFor(state.player_b.position_col, "B");
  const lastHitCol =
    state.last_event?.type === "HIT" ? state.last_event.col : null;
  const lastHitRow =
    state.last_event?.type === "HIT" ? state.last_event.row : null;
  const selectionReady = trapTurn
    ? selectedRows.length >= 1 && selectedRows.length <= trapNeed
    : selectedRows.length === 1;
  const youWin =
    !!state.winner &&
    ((state.winner === "PLAYER_A" && role === "player_a") ||
      (state.winner === "PLAYER_B" && role === "player_b"));

  const prevTurn = useRef(state.turn);
  const prevEvent = useRef(state.last_event?.type);

  useEffect(() => {
    void unlockAudio();
  }, []);

  useEffect(() => {
    const eventType = state.last_event?.type;
    if (eventType && eventType !== prevEvent.current) {
      if (eventType === "HIT") playSfx("hit");
      else if (eventType === "SAFE") playSfx("safe");
      else if (eventType === "WIN") playSfx("win");
      else if (eventType === "TRAP_SET") playSfx("confirm");
      prevEvent.current = eventType;
    }

    const myTurnNow =
      (state.turn === "PLAYER_A_TRAP" && role === "player_a") ||
      (state.turn === "PLAYER_A_STEP" && role === "player_a") ||
      (state.turn === "PLAYER_B_TRAP" && role === "player_b") ||
      (state.turn === "PLAYER_B_STEP" && role === "player_b");
    const wasMyTurn =
      (prevTurn.current === "PLAYER_A_TRAP" && role === "player_a") ||
      (prevTurn.current === "PLAYER_A_STEP" && role === "player_a") ||
      (prevTurn.current === "PLAYER_B_TRAP" && role === "player_b") ||
      (prevTurn.current === "PLAYER_B_STEP" && role === "player_b");

    if (myTurnNow && !wasMyTurn && !state.winner) {
      playSfx("turn");
    }
    prevTurn.current = state.turn;
  }, [state.turn, state.last_event, role, state.winner]);

  let phaseTitle = "Watch the current";
  let phaseHint = state.last_action_msg;
  let cta = "Waiting for the other bank...";
  let phaseIcon: ReactNode = null;

  if (state.winner) {
    phaseTitle = youWin ? "Far bank reached!" : "Washed away";
    phaseHint = state.last_action_msg;
    cta = youWin ? "You win" : "Rival wins";
  } else if (trapTurn) {
    phaseTitle =
      trapNeed === 2 ? "Sink up to two stones" : "Hide a sinking stone";
    phaseHint =
      trapNeed === 2
        ? `Rival is one step from winning. Pick 1 or 2 stones in column ${(state.active_col ?? 0) + 1}.`
        : `Pick one glowing stone in column ${(state.active_col ?? 0) + 1}. Only you see it.`;
    cta =
      selectedRows.length === 0
        ? trapNeed === 2
          ? "Pick 1 or 2 stones"
          : "Pick a stone to sink"
        : selectedRows.length === 2
          ? "Confirm 2 traps"
          : "Confirm trap";
    phaseIcon = <TrapIcon size={22} />;
  } else if (stepTurn) {
    phaseTitle = "Choose your footing";
    phaseHint =
      pendingCount === 2
        ? `Rival hid 2 sinking stones in column ${(state.active_col ?? 0) + 1}. Two are deadly — pick carefully.`
        : `Step onto one stone in column ${(state.active_col ?? 0) + 1}. Three are safe.`;
    cta = selectedRows.length === 0 ? "Pick a stone to step on" : "Confirm step";
    phaseIcon = <StepIcon size={22} />;
  } else if (state.turn === "PLAYER_A_TRAP" || state.turn === "PLAYER_B_TRAP") {
    const double = rivalMustDoubleTrap(state, role);
    phaseTitle = double
      ? "Rival can sink 2"
      : "Rival is hiding a trap";
    phaseHint = double
      ? `${rival} may hide up to 2 sinking stones — you're one step from winning.`
      : state.last_action_msg;
    phaseIcon = <TrapIcon size={22} />;
  } else {
    phaseTitle = "Rival is stepping";
    phaseHint =
      pendingCount === 2
        ? `You set 2 sinking stones. ${rival} must step...`
        : state.last_action_msg;
    phaseIcon = <StepIcon size={22} />;
  }

  function handleSelect(row: number) {
    playSfx("select");
    onSelect(row);
  }

  function handleConfirm() {
    playSfx("confirm");
    onConfirm();
  }

  function handleCopy() {
    playSfx("copy");
    onCopy();
  }

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.55rem,env(safe-area-inset-top))] sm:px-4">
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
            onClick={handleCopy}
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
          direction={role === "player_a" ? "right" : "left"}
        />
        <PlayerCard
          name={rival ?? "Waiting…"}
          label="Rival"
          tone={role === "player_a" ? "teal" : "gold"}
          progress={role === "player_a" ? bProgress : aProgress}
          active={!canAct && !state.winner}
          direction={role === "player_a" ? "left" : "right"}
        />
      </div>

      <motion.div
        key={`${canAct}-${state.turn}-${phaseTitle}`}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className={`mt-3 rounded-2xl border px-3.5 py-3 backdrop-blur-md ${
          state.winner
            ? "border-white/15 bg-black/35"
            : canAct
              ? "turn-yours border-amber-300/45 bg-amber-300/15"
              : "turn-theirs border-sky-300/25 bg-sky-950/45"
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
              canAct ? "bg-amber-300/25" : "bg-white/10"
            }`}
          >
            {phaseIcon ?? <span className="text-lg">🌊</span>}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p
                  className={`text-[11px] font-extrabold uppercase tracking-[0.22em] ${
                    canAct
                      ? "text-amber-200"
                      : state.winner
                        ? "text-white/50"
                        : "text-sky-200/80"
                  }`}
                >
                  {canAct
                    ? "● Your turn"
                    : state.winner
                      ? "Match over"
                      : "○ Their turn"}
                </p>
                <p className="font-display mt-0.5 text-lg leading-tight text-white">
                  {phaseTitle}
                </p>
              </div>
              {!state.winner ? (
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="rounded-full bg-black/25 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white/75">
                    Col {(state.active_col ?? 0) + 1}/5
                  </span>
                  {trapTurn && trapNeed === 2 ? (
                    <span className="rounded-full bg-orange-400/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-orange-950">
                      Up to 2 · {selectedRows.length}/2
                    </span>
                  ) : null}
                  {stepTurn && pendingCount === 2 ? (
                    <span className="rounded-full bg-rose-400/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-rose-950">
                      Rival set 2 sinks
                    </span>
                  ) : null}
                  {!canAct &&
                  (state.turn === "PLAYER_A_STEP" ||
                    state.turn === "PLAYER_B_STEP") &&
                  pendingCount === 2 ? (
                    <span className="rounded-full bg-orange-400/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-orange-950">
                      You set 2 sinks
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
            <p className="mt-1 text-sm leading-snug text-teal-50/75">{phaseHint}</p>
          </div>
        </div>
        {error ? <p className="mt-2 text-sm text-orange-300">{error}</p> : null}
      </motion.div>

      <div className="relative mt-3 flex flex-1 flex-col justify-center">
        <div
          className={`river-board ${canAct ? "" : "board-waiting"} ${
            state.winner ? "board-finished" : ""
          }`}
        >
          <div className="water-shimmer" />
          <div className="water-ripples" aria-hidden />

          <div className="relative z-[1] flex items-stretch gap-1.5 sm:gap-2">
            <RiverBank
              side="left"
              name={room.player_a_username}
              active={aOnBank}
              token={
                aOnBank ? (
                  <CharacterGold layoutId="token-gold" size={44} />
                ) : null
              }
            />

            <div className="grid min-w-0 flex-1 grid-cols-5 gap-1 sm:gap-1.5">
              {COLS.map((col) => {
                const active = state.active_col === col && !state.winner;
                return (
                  <div
                    key={col}
                    className={`flex flex-col gap-1 sm:gap-1.5 ${
                      active ? "col-active-lane" : ""
                    }`}
                  >
                    <span
                      className={`text-center text-[9px] font-bold ${
                        active ? "text-amber-200" : "text-white/30"
                      }`}
                    >
                      {col + 1}
                    </span>
                    {ROWS.map((row) => {
                      const selected =
                        canAct && active && selectedRows.includes(row);
                      const secret = myTraps.some(
                        (trap) =>
                          trap.row === row &&
                          trap.col === col &&
                          !trapTurn,
                      );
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
                            onSelect={handleSelect}
                          />
                          {justSank ? (
                            <span className="sink-burst" aria-hidden />
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            <RiverBank
              side="right"
              name={room.player_b_username ?? "Player B"}
              active={bOnBank}
              token={
                bOnBank ? (
                  <CharacterTeal layoutId="token-teal" size={44} />
                ) : null
              }
            />
          </div>

          {!canAct && !state.winner ? (
            <div className="pointer-events-none absolute inset-x-4 bottom-3 z-10 flex justify-center">
              <span className="rounded-full border border-white/15 bg-black/45 px-3 py-1 text-[11px] font-medium text-white/70 backdrop-blur">
                Waiting on {rival}…
              </span>
            </div>
          ) : null}

          <AnimatePresence>
            {splash && !state.winner ? (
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

          <AnimatePresence>
            {state.winner ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={`endgame-overlay absolute inset-0 z-30 grid place-items-center ${
                  youWin ? "endgame-win" : "endgame-lose"
                }`}
              >
                <span className="endgame-ray" aria-hidden />
                <span className="endgame-ray endgame-ray-2" aria-hidden />
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <motion.span
                    key={i}
                    className="endgame-spark"
                    initial={{ opacity: 0, scale: 0, y: 12 }}
                    animate={{
                      opacity: [0, 1, 0.4],
                      scale: [0.4, 1.1, 0.8],
                      y: [8, -18 - i * 4, -28 - i * 6],
                      x: ((i % 2 === 0 ? 1 : -1) * (12 + i * 10)),
                    }}
                    transition={{
                      duration: 1.6,
                      delay: 0.08 * i,
                      repeat: Infinity,
                      repeatDelay: 0.4,
                    }}
                  />
                ))}
                <motion.div
                  initial={{ scale: 0.72, y: 28, opacity: 0 }}
                  animate={{ scale: 1, y: 0, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 220, damping: 18 }}
                  className="relative z-10 mx-4 max-w-sm rounded-[1.75rem] border border-white/25 bg-black/55 px-6 py-7 text-center shadow-2xl backdrop-blur-xl"
                >
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.28em] text-white/55">
                    Game over
                  </p>
                  <p className="font-display mt-2 text-3xl leading-none text-white sm:text-4xl">
                    {youWin ? "You made it" : "Rival crossed"}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-white/70">
                    {youWin
                      ? `Safe on the far bank. ${rival} watches from the river.`
                      : `${rival} reached the far bank first.`}
                  </p>
                  <div className="mt-5 flex justify-center">
                    {youWin ? (
                      role === "player_a" ? (
                        <CharacterGold size={64} bounce />
                      ) : (
                        <CharacterTeal size={64} bounce />
                      )
                    ) : role === "player_a" ? (
                      <CharacterTeal size={64} bounce />
                    ) : (
                      <CharacterGold size={64} bounce />
                    )}
                  </div>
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
            disabled={!canAct || !selectionReady || busy}
            onClick={handleConfirm}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-bold shadow-lg transition disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/35 disabled:shadow-none ${
              mode === "trap"
                ? "bg-orange-400 text-orange-950 shadow-orange-900/25"
                : canAct
                  ? "bg-amber-300 text-amber-950 shadow-amber-900/20"
                  : "bg-white/10 text-white/40"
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
        {canAct && !selectionReady ? (
          <p className="mt-2 text-center text-[11px] text-white/45">
            {trapTurn && trapNeed === 2
              ? "Tap one stone, or a second to sink two"
              : "Tap a glowing stone in the highlighted column"}
          </p>
        ) : null}
        {canAct &&
        selectionReady &&
        trapTurn &&
        trapNeed === 2 &&
        selectedRows.length === 1 ? (
          <p className="mt-2 text-center text-[11px] text-white/45">
            Confirm 1, or tap another stone to sink 2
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
  direction: "left" | "right";
}) {
  return (
    <div
      className={`rounded-2xl border px-2.5 py-2 transition ${
        active
          ? "border-amber-300/40 bg-amber-300/10 shadow-lg shadow-amber-900/10"
          : "border-white/10 bg-black/25"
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
            {initialsFrom(name)} · {progress}/5 cols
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
  side: "left" | "right";
  name: string;
  active: boolean;
  token: ReactNode;
}) {
  return (
    <div
      className={`bank-side ${side === "left" ? "bank-west" : "bank-east"} ${
        active ? "bank-active" : "bank-idle"
      }`}
    >
      <div className="flex flex-col items-center gap-1 text-center">
        <span className="text-base" aria-hidden>
          {side === "left" ? "🌲" : "🌿"}
        </span>
        <p className="text-[8px] font-bold uppercase tracking-[0.12em] text-white/55 sm:text-[10px]">
          {side === "left" ? "West" : "East"}
        </p>
        <p className="hidden max-w-[4.5rem] truncate text-[10px] font-semibold text-white/85 sm:block">
          {name}
        </p>
        <div className="flex min-h-11 min-w-11 items-center justify-center">
          {token}
        </div>
      </div>
    </div>
  );
}
