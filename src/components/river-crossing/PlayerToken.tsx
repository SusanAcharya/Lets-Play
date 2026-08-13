"use client";

import { motion } from "framer-motion";

export function initialsFrom(name: string | null | undefined) {
  const cleaned = (name ?? "?").trim();
  if (!cleaned) return "?";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`;
}

/** Gold traveler (Player A) — warm cloak, walks south. */
export function CharacterGold({
  size = 44,
  bounce = true,
  layoutId,
}: {
  size?: number;
  bounce?: boolean;
  layoutId?: string;
}) {
  return (
    <motion.div
      layoutId={layoutId}
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
      className={bounce ? "char-bob" : undefined}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 64 64" width={size} height={size} fill="none">
        <ellipse cx="32" cy="58" rx="14" ry="4" fill="rgba(0,0,0,0.28)" />
        <path
          d="M20 34c0 12 4 20 12 22 8-2 12-10 12-22 0-4-5-8-12-8s-12 4-12 8Z"
          fill="#c4841d"
        />
        <path
          d="M22 36c2 10 5 16 10 18 5-2 8-8 10-18"
          stroke="#f0b429"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="32" cy="22" r="10" fill="#f6d7a8" />
        <path
          d="M22 20c2-8 7-11 10-11s8 3 10 11"
          fill="#5b3a1a"
        />
        <circle cx="28" cy="22" r="1.4" fill="#3b2508" />
        <circle cx="36" cy="22" r="1.4" fill="#3b2508" />
        <path d="M29 26c1.2 1.4 4.8 1.4 6 0" stroke="#b45309" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M18 38c6 2 8 6 8 10" stroke="#f0b429" strokeWidth="3" strokeLinecap="round" />
        <path d="M46 38c-6 2-8 6-8 10" stroke="#f0b429" strokeWidth="3" strokeLinecap="round" />
        <path d="M30 54l-2 6M34 54l2 6" stroke="#7c4a12" strokeWidth="3" strokeLinecap="round" />
        {/* pack / lantern */}
        <circle cx="44" cy="34" r="4" fill="#fde68a" stroke="#d97706" strokeWidth="1.2" />
        <path d="M44 30v-3" stroke="#d97706" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </motion.div>
  );
}

/** Teal traveler (Player B) — cool cloak, walks north. */
export function CharacterTeal({
  size = 44,
  bounce = true,
  layoutId,
}: {
  size?: number;
  bounce?: boolean;
  layoutId?: string;
}) {
  return (
    <motion.div
      layoutId={layoutId}
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
      className={bounce ? "char-bob" : undefined}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 64 64" width={size} height={size} fill="none">
        <ellipse cx="32" cy="58" rx="14" ry="4" fill="rgba(0,0,0,0.28)" />
        <path
          d="M20 34c0 12 4 20 12 22 8-2 12-10 12-22 0-4-5-8-12-8s-12 4-12 8Z"
          fill="#0f766e"
        />
        <path
          d="M22 36c2 10 5 16 10 18 5-2 8-8 10-18"
          stroke="#5eead4"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="32" cy="22" r="10" fill="#f6d7a8" />
        <path d="M21 18c3-7 8-10 11-10s8 3 11 10c-3 2-7 3-11 3s-8-1-11-3Z" fill="#134e4a" />
        <circle cx="28" cy="22" r="1.4" fill="#042f2e" />
        <circle cx="36" cy="22" r="1.4" fill="#042f2e" />
        <path d="M29 26c1.2 1.4 4.8 1.4 6 0" stroke="#0f766e" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M18 38c6 2 8 6 8 10" stroke="#2dd4bf" strokeWidth="3" strokeLinecap="round" />
        <path d="M46 38c-6 2-8 6-8 10" stroke="#2dd4bf" strokeWidth="3" strokeLinecap="round" />
        <path d="M30 54l-2 6M34 54l2 6" stroke="#115e59" strokeWidth="3" strokeLinecap="round" />
        <path d="M40 32c4-1 7 1 8 4" stroke="#99f6e4" strokeWidth="2" strokeLinecap="round" />
        <circle cx="49" cy="37" r="2.5" fill="#99f6e4" />
      </svg>
    </motion.div>
  );
}

export function PlayerToken({
  tone,
  size = "md",
  layoutId,
  name,
}: {
  tone: "gold" | "teal";
  size?: "sm" | "md" | "lg";
  layoutId?: string;
  name?: string;
}) {
  const px = size === "lg" ? 52 : size === "sm" ? 32 : 42;
  const Comp = tone === "gold" ? CharacterGold : CharacterTeal;
  return (
    <div className="relative flex flex-col items-center" title={name}>
      <Comp size={px} layoutId={layoutId} />
    </div>
  );
}

export function TrapIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <ellipse cx="12" cy="16" rx="8" ry="4" fill="#3d2414" opacity="0.85" />
      <path
        d="M6 15c1.5-4 3-7 6-9 3 2 4.5 5 6 9"
        stroke="#ff7a59"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M9 14l3-5 3 5" stroke="#fbbf24" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="12" cy="16" r="1.5" fill="#ffb199" />
    </svg>
  );
}

export function StepIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <ellipse cx="12" cy="15.5" rx="4.2" ry="5.2" fill="#fef3c7" />
      <circle cx="8.6" cy="8.8" r="1.5" fill="#fef3c7" />
      <circle cx="11.3" cy="7.4" r="1.6" fill="#fef3c7" />
      <circle cx="14.1" cy="7.6" r="1.45" fill="#fef3c7" />
      <circle cx="16.2" cy="9.2" r="1.25" fill="#fef3c7" />
    </svg>
  );
}

export function DirectionArrow({
  direction,
}: {
  direction: "down" | "up" | "left" | "right";
}) {
  const path =
    direction === "down"
      ? "M6 2v7M3.5 6.5 6 9.5 8.5 6.5"
      : direction === "up"
        ? "M6 10V3M3.5 5.5 6 2.5 8.5 5.5"
        : direction === "right"
          ? "M2 6h7M6.5 3.5 9.5 6 6.5 8.5"
          : "M10 6H3M5.5 3.5 2.5 6 5.5 8.5";

  return (
    <span
      className={`inline-flex h-5 w-5 items-center justify-center rounded-full ${
        direction === "right" || direction === "down"
          ? "bg-amber-300/20 text-amber-200"
          : "bg-teal-300/20 text-teal-200"
      }`}
      aria-hidden
    >
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
        <path
          d={path}
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
