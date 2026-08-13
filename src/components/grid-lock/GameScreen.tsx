"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BurnBurst,
  CharacterEmber,
  CharacterGlacier,
  SharedPawn,
  TileCrack,
} from "@/components/grid-lock/Pieces";
import {
  isDestroyed,
  sameCell,
  validDestinations,
} from "@/lib/gridlock/moves";
import { playSfx, unlockAudio } from "@/lib/gridlock/sfx";
import type { Cell, GridLockRoom, PlayerRole } from "@/lib/gridlock/types";
import { GRID_SIZE } from "@/lib/gridlock/types";

export function GameScreen({
  room,
  role,
  selected,
  busy,
  copied,
  error,
  onSelect,
  onConfirm,
  onCopy,
  onLeave,
  onPlayAgain,
}: {
  room: GridLockRoom;
  role: PlayerRole;
  selected: Cell | null;
  busy: boolean;
  copied: boolean;
  error: string | null;
  onSelect: (cell: Cell) => void;
  onConfirm: () => void;
  onCopy: () => void;
  onLeave: () => void;
  onPlayAgain: () => void;
}) {
  const state = room.game_state;
  const myTurn =
    room.status === "PLAYING" &&
    !state.winner &&
    state.current_turn === role &&
    !busy;
  const destinations = myTurn ? validDestinations(state) : [];
  const isSelectable = (cell: Cell) =>
    destinations.some((d) => sameCell(d, cell));

  const you =
    role === "player_1" ? room.player_1_username : room.player_2_username;
  const rival =
    role === "player_1" ? room.player_2_username : room.player_1_username;
  const youWon = state.winner === role;
  const finished = Boolean(state.winner);
  const burnedCount = state.destroyed_tiles.length;
  const lastBurn = state.last_move?.from ?? null;

  const prevTurn = useRef(state.current_turn);
  const prevMoveKey = useRef<string | null>(null);
  const prevWinner = useRef(state.winner);
  const skipSfx = useRef(true);

  useEffect(() => {
    void unlockAudio();
  }, []);

  useEffect(() => {
    if (skipSfx.current) {
      skipSfx.current = false;
      prevTurn.current = state.current_turn;
      prevWinner.current = state.winner;
      prevMoveKey.current = state.last_move
        ? `${state.last_move.to.r},${state.last_move.to.c},${state.last_move.by}`
        : null;
      return;
    }

    const moveKey = state.last_move
      ? `${state.last_move.to.r},${state.last_move.to.c},${state.last_move.by}`
      : null;

    if (moveKey && moveKey !== prevMoveKey.current) {
      playSfx("move");
      window.setTimeout(() => playSfx("burn"), 90);
      prevMoveKey.current = moveKey;
    }

    if (state.winner && state.winner !== prevWinner.current) {
      playSfx(state.winner === role ? "win" : "lose");
      prevWinner.current = state.winner;
    }

    if (
      state.current_turn === role &&
      prevTurn.current !== role &&
      !state.winner
    ) {
      playSfx("turn");
    }
    prevTurn.current = state.current_turn;
  }, [state.current_turn, state.last_move, state.winner, role]);

  function handleSelect(cell: Cell) {
    playSfx("select");
    onSelect(cell);
  }

  function handleConfirm() {
    onConfirm();
  }

  function handleCopy() {
    playSfx("copy");
    onCopy();
  }

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pb-8 pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onLeave}
          className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-sm text-slate-200/80"
        >
          Leave
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="rounded-full border border-amber-200/20 bg-amber-300/10 px-3 py-1.5 text-sm font-semibold tracking-[0.14em] text-amber-100"
        >
          {copied ? "Copied" : room.code}
        </button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <PlayerCard
          name={you ?? "You"}
          label="You"
          tone={role === "player_1" ? "ember" : "glacier"}
          active={!finished && myTurn}
          waiting={!finished && !myTurn}
        />
        <PlayerCard
          name={rival ?? "…"}
          label="Rival"
          tone={role === "player_1" ? "glacier" : "ember"}
          active={!finished && !myTurn}
          waiting={!finished && myTurn}
        />
      </div>

      <div className="mt-4 flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.18em] text-white/45">
        <span>
          {finished ? "Match over" : myTurn ? "Your move" : "Rival's move"}
        </span>
        <span className="text-amber-200/70">{burnedCount} burned</span>
      </div>

      <div
        className={`gridlock-board mt-3 ${
          finished ? "board-finished" : myTurn ? "turn-yours" : "turn-theirs"
        }`}
      >
        <div className="gridlock-board-glow" />
        <div className="relative grid grid-cols-6 gap-1.5 sm:gap-2">
          {Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, i) => {
            const r = Math.floor(i / GRID_SIZE);
            const c = i % GRID_SIZE;
            const cell = { r, c };
            const burned = isDestroyed(state.destroyed_tiles, r, c);
            const hasPawn = sameCell(state.pawn_position, cell);
            const selectable = isSelectable(cell);
            const isSelected = selected ? sameCell(selected, cell) : false;
            const justBurned =
              lastBurn !== null && sameCell(lastBurn, cell) && burned;

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                disabled={!selectable}
                onClick={() => handleSelect(cell)}
                className={[
                  "gridlock-cell",
                  burned ? "gridlock-cell-burned" : "gridlock-cell-live",
                  hasPawn ? "gridlock-cell-pawn" : "",
                  selectable ? "gridlock-cell-valid" : "",
                  isSelected ? "gridlock-cell-selected" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                aria-label={`Cell ${r + 1}, ${c + 1}`}
              >
                {!burned ? <span className="gridlock-tile-shine" /> : null}
                {!burned && (r + c) % 3 === 0 ? <TileCrack /> : null}
                {burned ? (
                  <>
                    <span className="gridlock-abyss" />
                    {justBurned ? <BurnBurst /> : null}
                  </>
                ) : null}
                {hasPawn ? (
                  <span className="gridlock-pawn-slot">
                    <SharedPawn size={34} />
                  </span>
                ) : null}
                {selectable ? <span className="gridlock-valid-ring" /> : null}
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-4 text-center text-sm text-slate-200/75">
        {finished
          ? youWon
            ? "The Lockwalker left them nowhere to stand."
            : "No legal moves left — the grid locked you out."
          : myTurn
            ? "Tap a glowing tile (1–3 spaces), then confirm."
            : `Waiting for ${rival ?? "your rival"}…`}
      </p>

      {error ? (
        <p className="mt-3 text-center text-sm text-orange-300">{error}</p>
      ) : null}

      <div className="mt-auto space-y-3 pt-6">
        {finished ? (
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full rounded-2xl bg-amber-300 py-3.5 text-sm font-bold text-amber-950"
          >
            Back to lobby
          </button>
        ) : (
          <button
            type="button"
            disabled={!selected || !myTurn || busy}
            onClick={handleConfirm}
            className="w-full rounded-2xl bg-amber-300 py-3.5 text-sm font-bold text-amber-950 shadow-lg shadow-amber-900/25 disabled:opacity-40"
          >
            {busy ? "Moving…" : "Confirm move"}
          </button>
        )}
      </div>

      <AnimatePresence>
        {finished ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`endgame-overlay absolute inset-x-4 top-36 bottom-28 rounded-[1.75rem] ${
              youWon ? "endgame-win" : "endgame-lose"
            }`}
          >
            <div className="endgame-ray" />
            <div className="endgame-ray endgame-ray-2" />
            <div className="relative z-10 grid h-full place-items-center px-6 text-center">
              <div>
                <div className="mx-auto mb-3 flex justify-center">
                  {youWon ? (
                    role === "player_1" ? (
                      <CharacterEmber size={56} />
                    ) : (
                      <CharacterGlacier size={56} />
                    )
                  ) : (
                    <SharedPawn size={52} bounce={false} />
                  )}
                </div>
                <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-white/70">
                  {youWon ? "Victory" : "Locked out"}
                </p>
                <p className="font-display mt-2 text-4xl text-white">
                  {youWon ? "You win" : "You lose"}
                </p>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function PlayerCard({
  name,
  label,
  tone,
  active,
  waiting,
}: {
  name: string;
  label: string;
  tone: "ember" | "glacier";
  active: boolean;
  waiting: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 transition ${
        active
          ? tone === "ember"
            ? "border-amber-300/40 bg-amber-400/10 shadow-[0_0_20px_rgba(251,191,36,0.12)]"
            : "border-sky-300/40 bg-sky-400/10 shadow-[0_0_20px_rgba(56,189,248,0.12)]"
          : "border-white/10 bg-black/20"
      } ${waiting ? "opacity-70" : ""}`}
    >
      {tone === "ember" ? (
        <CharacterEmber size={40} bounce={active} />
      ) : (
        <CharacterGlacier size={40} bounce={active} />
      )}
      <div className="min-w-0">
        <p
          className={`text-[10px] font-bold uppercase tracking-[0.16em] ${
            tone === "ember" ? "text-amber-200/80" : "text-sky-200/80"
          }`}
        >
          {label}
          {active ? " · turn" : ""}
        </p>
        <p className="truncate text-sm font-semibold text-white">{name}</p>
      </div>
    </div>
  );
}
