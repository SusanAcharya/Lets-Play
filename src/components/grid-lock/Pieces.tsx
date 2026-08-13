"use client";

import { motion } from "framer-motion";

/** Shared Lockwalker — the one pawn both players command. */
export function SharedPawn({
  size = 36,
  bounce = true,
}: {
  size?: number;
  bounce?: boolean;
}) {
  return (
    <motion.div
      layoutId="gridlock-pawn"
      transition={{ type: "spring", stiffness: 420, damping: 30 }}
      className={bounce ? "gridlock-pawn-bob" : undefined}
      style={{ width: size, height: size, zIndex: 3 }}
      aria-hidden
    >
      <svg viewBox="0 0 64 64" width={size} height={size} fill="none">
        <ellipse cx="32" cy="58" rx="13" ry="3.5" fill="rgba(0,0,0,0.35)" />
        {/* cloak */}
        <path
          d="M20 33c0 13 4 21 12 23 8-2 12-10 12-23 0-4-5-9-12-9s-12 5-12 9Z"
          fill="#b45309"
        />
        <path
          d="M22 35c2 11 5 17 10 19 5-2 8-8 10-19"
          stroke="#fbbf24"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* head */}
        <circle cx="32" cy="21" r="10" fill="#f6d7a8" />
        <path
          d="M21 19c2-8 7-11 11-11s9 3 11 11c-2 1-6 2-11 2s-9-1-11-2Z"
          fill="#78350f"
        />
        <circle cx="28" cy="21" r="1.35" fill="#3b2508" />
        <circle cx="36" cy="21" r="1.35" fill="#3b2508" />
        <path
          d="M29 25c1.1 1.3 4.9 1.3 6 0"
          stroke="#b45309"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        {/* arms + key */}
        <path
          d="M18 37c6 2 8 6 8 10"
          stroke="#f59e0b"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M46 37c-6 2-8 6-8 10"
          stroke="#f59e0b"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="48" cy="36" r="5" stroke="#fde68a" strokeWidth="2" fill="#92400e" />
        <rect x="47" y="40" width="2" height="7" rx="1" fill="#fde68a" />
        <path d="M47 44h4M47 46h3" stroke="#fde68a" strokeWidth="1.2" strokeLinecap="round" />
        {/* boots */}
        <path
          d="M30 53l-2 6M34 53l2 6"
          stroke="#78350f"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* lock badge */}
        <rect x="28" y="38" width="8" height="7" rx="1.5" fill="#fde68a" />
        <path
          d="M30 38v-2a2 2 0 0 1 4 0v2"
          stroke="#fde68a"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </motion.div>
  );
}

/** Player 1 — Ember. */
export function CharacterEmber({
  size = 44,
  bounce = true,
}: {
  size?: number;
  bounce?: boolean;
}) {
  return (
    <div
      className={bounce ? "gridlock-pawn-bob" : undefined}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 64 64" width={size} height={size} fill="none">
        <ellipse cx="32" cy="58" rx="14" ry="4" fill="rgba(0,0,0,0.28)" />
        <path
          d="M19 34c0 12 5 20 13 22 8-2 13-10 13-22 0-4-6-8-13-8s-13 4-13 8Z"
          fill="#c2410c"
        />
        <path
          d="M22 36c2 10 5 16 10 18 5-2 8-8 10-18"
          stroke="#fdba74"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="32" cy="21" r="10" fill="#f6d7a8" />
        <path
          d="M21 18c3-8 8-11 11-11s8 3 11 11c-3 2-7 3-11 3s-8-1-11-3Z"
          fill="#7c2d12"
        />
        <path d="M26 12c2-3 5-4 6-4" stroke="#ea580c" strokeWidth="2" strokeLinecap="round" />
        <circle cx="28" cy="21" r="1.4" fill="#431407" />
        <circle cx="36" cy="21" r="1.4" fill="#431407" />
        <path
          d="M29 25c1.2 1.4 4.8 1.4 6 0"
          stroke="#9a3412"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M17 38c6 2 8 6 8 10"
          stroke="#fb923c"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M47 38c-6 2-8 6-8 10"
          stroke="#fb923c"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M30 54l-2 6M34 54l2 6"
          stroke="#7c2d12"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="44" cy="33" r="4.5" fill="#fbbf24" opacity="0.9" />
        <circle cx="44" cy="33" r="2" fill="#fff7ed" />
      </svg>
    </div>
  );
}

/** Player 2 — Glacier. */
export function CharacterGlacier({
  size = 44,
  bounce = true,
}: {
  size?: number;
  bounce?: boolean;
}) {
  return (
    <div
      className={bounce ? "gridlock-pawn-bob" : undefined}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 64 64" width={size} height={size} fill="none">
        <ellipse cx="32" cy="58" rx="14" ry="4" fill="rgba(0,0,0,0.28)" />
        <path
          d="M19 34c0 12 5 20 13 22 8-2 13-10 13-22 0-4-6-8-13-8s-13 4-13 8Z"
          fill="#0369a1"
        />
        <path
          d="M22 36c2 10 5 16 10 18 5-2 8-8 10-18"
          stroke="#7dd3fc"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="32" cy="21" r="10" fill="#f6d7a8" />
        <path
          d="M21 18c3-8 8-11 11-11s8 3 11 11c-3 2-7 3-11 3s-8-1-11-3Z"
          fill="#0c4a6e"
        />
        <circle cx="28" cy="21" r="1.4" fill="#082f49" />
        <circle cx="36" cy="21" r="1.4" fill="#082f49" />
        <path
          d="M29 25c1.2 1.4 4.8 1.4 6 0"
          stroke="#0369a1"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M17 38c6 2 8 6 8 10"
          stroke="#38bdf8"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M47 38c-6 2-8 6-8 10"
          stroke="#38bdf8"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M30 54l-2 6M34 54l2 6"
          stroke="#0c4a6e"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M44 30l3 5-3 5-3-5 3-5Z"
          fill="#bae6fd"
          stroke="#7dd3fc"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}

export function BurnBurst() {
  return <span className="gridlock-burn-burst" aria-hidden />;
}

export function TileCrack() {
  return (
    <svg
      className="gridlock-crack"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden
    >
      <path
        d="M18 4l2 10-4 4 3 8-2 10M22 8l4 9-3 5 5 10"
        stroke="rgba(251,191,36,0.35)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
