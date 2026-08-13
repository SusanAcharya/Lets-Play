"use client";

import Link from "next/link";
import { motion } from "framer-motion";

const games = [
  {
    href: "/games/river-crossing",
    name: "River Crossing",
    subtitle: "Sinking Stones",
    blurb:
      "Hide a trap. Force a misstep. Race bank to bank across a shifting river.",
    cta: "Enter the river",
    accent: "amber" as const,
    preview: "river" as const,
  },
  {
    href: "/games/grid-lock",
    name: "Grid Lock",
    subtitle: "Shared Pawn",
    blurb:
      "Move one pawn on a 6×6 grid. Burn the tile you leave. Trap your rival.",
    cta: "Lock the grid",
    accent: "slate" as const,
    preview: "grid" as const,
  },
];

export function HomePage() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <div className="pointer-events-none absolute inset-0 river-flow opacity-50" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(240,180,41,0.14),transparent_42%)]" />
      <div className="pointer-events-none absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-teal-400/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-10 h-80 w-80 rounded-full bg-amber-300/10 blur-3xl" />

      <main className="relative z-10 mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-14 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="text-center"
        >
          <div
            className="mx-auto grid h-14 w-14 place-items-center rounded-[1.35rem] shadow-lg shadow-black/35"
            style={{
              background:
                "radial-gradient(circle at 30% 25%, #f0dfc0, #b08a55 55%, #6f4f2f)",
            }}
          />
          <h1 className="font-display mt-6 text-5xl leading-none tracking-tight text-white sm:text-6xl">
            Let&apos;s Play
          </h1>
          <p className="mx-auto mt-4 max-w-sm text-base leading-relaxed text-teal-50/75 sm:text-lg">
            Real-time games for two. Pick a table and share a room code.
          </p>
        </motion.div>

        <ul className="mt-12 space-y-3">
          {games.map((game, index) => (
            <motion.li
              key={game.href}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 + index * 0.08, duration: 0.4 }}
            >
              <Link
                href={game.href}
                className="group block rounded-[1.5rem] border border-white/12 bg-white/[0.06] px-4 py-4 transition hover:border-white/22 hover:bg-white/[0.1] sm:px-5 sm:py-5"
              >
                <div className="flex items-center gap-4">
                  <GamePreview kind={game.preview} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <h2 className="font-display text-xl text-white sm:text-2xl">
                        {game.name}
                      </h2>
                      <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.18em] text-white/45">
                        2P
                      </span>
                    </div>
                    <p
                      className={
                        game.accent === "amber"
                          ? "mt-0.5 text-xs font-semibold text-amber-200/85"
                          : "mt-0.5 text-xs font-semibold text-sky-200/80"
                      }
                    >
                      {game.subtitle}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-teal-50/65">
                      {game.blurb}
                    </p>
                    <p
                      className={
                        game.accent === "amber"
                          ? "mt-3 text-sm font-semibold text-amber-200 transition group-hover:text-amber-100"
                          : "mt-3 text-sm font-semibold text-sky-200 transition group-hover:text-sky-100"
                      }
                    >
                      {game.cta} →
                    </p>
                  </div>
                </div>
              </Link>
            </motion.li>
          ))}
        </ul>
      </main>
    </div>
  );
}

function GamePreview({ kind }: { kind: "river" | "grid" }) {
  if (kind === "river") {
    return (
      <div className="relative hidden h-[4.75rem] w-[4.75rem] shrink-0 overflow-hidden rounded-2xl sm:block">
        <div className="absolute inset-0 bg-[#0a5560]" />
        <div className="absolute inset-x-2 top-2 h-3 rounded-md bg-[#6d8b5e]/45" />
        <div className="absolute inset-x-2 bottom-2 grid grid-cols-4 gap-0.5">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <span
              key={i}
              className="aspect-square rounded-[30%]"
              style={{
                background:
                  "radial-gradient(circle at 30% 25%, #e8d2a8, #9a6f3f)",
                opacity: 0.5 + (i % 3) * 0.15,
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative hidden h-[4.75rem] w-[4.75rem] shrink-0 overflow-hidden rounded-2xl sm:block">
      <div className="absolute inset-0 bg-[#1a2430]" />
      <div className="absolute inset-2 grid grid-cols-6 grid-rows-6 gap-px">
        {Array.from({ length: 36 }, (_, i) => {
          const destroyed = i === 0 || i === 7 || i === 14 || i === 21;
          const pawn = i === 15;
          return (
            <span
              key={i}
              className={
                destroyed
                  ? "rounded-[2px] bg-black/50"
                  : pawn
                    ? "rounded-[2px] bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.55)]"
                    : "rounded-[2px] bg-slate-400/35"
              }
            />
          );
        })}
      </div>
    </div>
  );
}
