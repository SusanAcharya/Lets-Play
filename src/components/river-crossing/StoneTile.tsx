"use client";

import { motion } from "framer-motion";
import { CharacterGold, CharacterTeal, StepIcon, TrapIcon } from "./PlayerToken";

type Mode = "trap" | "step" | "idle";

export function StoneTile({
  row,
  col,
  active,
  selectable,
  selected,
  mode,
  secretTrap,
  occupant,
  onSelect,
}: {
  row: number;
  col: number;
  active: boolean;
  selectable: boolean;
  selected: boolean;
  mode: Mode;
  secretTrap: boolean;
  occupant: "A" | "B" | "AB" | null;
  onSelect: (row: number) => void;
}) {
  const passed = !active && occupant !== null;
  const dim = !active && !passed;

  return (
    <motion.button
      type="button"
      disabled={!selectable}
      onClick={() => onSelect(row)}
      whileTap={selectable ? { scale: 0.9 } : undefined}
      aria-label={`Stone column ${col + 1}, row ${row + 1}`}
      className={[
        "stone",
        dim ? "stone-dim" : "",
        passed ? "stone-passed" : "",
        active ? "stone-active-row" : "",
        selectable ? "stone-selectable cursor-pointer" : "cursor-default",
        selected ? "stone-selected" : "",
        selected && mode === "trap" ? "stone-selected-trap" : "",
        secretTrap ? "stone-secret-trap" : "",
        occupant ? "stone-occupied" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* moss / grit marks */}
      <span className="stone-moss" aria-hidden />

      {secretTrap ? (
        <span className="absolute -top-1 left-1/2 z-[3] flex -translate-x-1/2 items-center gap-0.5 rounded-full bg-orange-400 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-orange-950 shadow">
          <TrapIcon size={10} />
          trap
        </span>
      ) : null}

      {selected ? (
        <span
          className={`absolute inset-0 z-[2] grid place-items-center rounded-[28%] ${
            mode === "trap" ? "bg-black/40" : "bg-amber-300/25"
          }`}
        >
          {mode === "trap" ? (
            <span className="flex flex-col items-center gap-0.5">
              <TrapIcon size={26} />
              <span className="text-[9px] font-bold uppercase tracking-wider text-orange-100">
                Sink
              </span>
            </span>
          ) : (
            <span className="flex flex-col items-center gap-0.5">
              <StepIcon size={24} />
              <span className="text-[9px] font-bold uppercase tracking-wider text-amber-50">
                Step
              </span>
            </span>
          )}
        </span>
      ) : null}

      {occupant && !selected ? (
        <span className="absolute inset-0 z-[3] flex items-end justify-center pb-0.5">
          {(occupant === "A" || occupant === "AB") && (
            <CharacterGold
              layoutId="token-gold"
              size={occupant === "AB" ? 28 : 36}
            />
          )}
          {(occupant === "B" || occupant === "AB") && (
            <CharacterTeal
              layoutId="token-teal"
              size={occupant === "AB" ? 28 : 36}
            />
          )}
        </span>
      ) : null}

      {active && !selected && !occupant ? (
        <span className="absolute inset-0 grid place-items-center">
          <span className="stone-spark" />
        </span>
      ) : null}
    </motion.button>
  );
}
