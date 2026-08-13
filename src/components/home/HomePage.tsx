"use client";

import Link from "next/link";
import { motion } from "framer-motion";

export function HomePage() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <div className="pointer-events-none absolute inset-0 river-flow opacity-70" />
      <div className="pointer-events-none absolute -left-20 top-24 h-64 w-64 rounded-full bg-teal-400/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-16 bottom-20 h-72 w-72 rounded-full bg-amber-300/15 blur-3xl" />

      <header className="relative z-10 flex items-center justify-between px-5 pt-6 sm:px-8">
        <div className="flex items-center gap-3">
          <span
            className="grid h-11 w-11 place-items-center rounded-[1.15rem] shadow-lg shadow-black/30"
            style={{
              background:
                "radial-gradient(circle at 30% 25%, #f0dfc0, #b08a55 55%, #6f4f2f)",
            }}
          />
          <div>
            <p className="font-display text-xl leading-none text-amber-100">
              Let&apos;s Play
            </p>
            <p className="mt-1 text-xs tracking-wide text-teal-100/65">
              Real-time games for two
            </p>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-10 sm:px-8">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-[11px] font-bold uppercase tracking-[0.28em] text-amber-200/80"
        >
          Open table
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="font-display mt-3 max-w-xl text-4xl leading-[1.05] text-white sm:text-6xl"
        >
          Let&apos;s Play
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mt-4 max-w-md text-base leading-relaxed text-teal-50/80 sm:text-lg"
        >
          Sit down with a friend. Cross a river of sinking stones — more games
          land on this shelf soon.
        </motion.p>

        <div className="mt-10 grid gap-4">
          <Link href="/games/river-crossing" className="group">
            <motion.article
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16 }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.985 }}
              className="overflow-hidden rounded-[1.75rem] border border-white/15 bg-gradient-to-br from-white/15 to-white/5 p-5 shadow-2xl shadow-black/30 backdrop-blur-md sm:p-6"
            >
              <div className="flex gap-4">
                <div className="relative hidden h-28 w-28 shrink-0 overflow-hidden rounded-2xl sm:block">
                  <div className="absolute inset-0 bg-[#0a5560]" />
                  <div className="absolute inset-x-2 top-2 h-4 rounded-md bg-[#6d8b5e]/40" />
                  <div className="absolute inset-x-2 bottom-2 grid grid-cols-5 gap-0.5">
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                      <span
                        key={i}
                        className="aspect-square rounded-[30%]"
                        style={{
                          background:
                            "radial-gradient(circle at 30% 25%, #e8d2a8, #9a6f3f)",
                          opacity: 0.55 + (i % 3) * 0.15,
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-200">
                        Available now
                      </p>
                      <h2 className="font-display mt-1.5 text-2xl text-white sm:text-3xl">
                        River Crossing
                      </h2>
                      <p className="mt-1 text-sm text-teal-50/75">
                        Sinking Stones
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-300 px-3 py-1 text-xs font-bold text-amber-950">
                      2P
                    </span>
                  </div>
                  <p className="mt-3 max-w-md text-sm leading-relaxed text-teal-50/70">
                    Hide one sinking stone. Watch your rival choose. First to
                    the opposite bank wins — unless the river takes them back.
                  </p>
                  <p className="mt-4 text-sm font-semibold text-amber-200 transition group-hover:text-amber-100">
                    Enter the river →
                  </p>
                </div>
              </div>
            </motion.article>
          </Link>

          <motion.article
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24 }}
            className="rounded-[1.75rem] border border-dashed border-white/20 bg-black/15 px-5 py-5 sm:px-6"
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/40">
              Coming soon
            </p>
            <h2 className="font-display mt-2 text-xl text-white/65">
              More tables are being set
            </h2>
            <p className="mt-2 text-sm text-white/40">
              This shelf grows with each new game. River Crossing is the first
              open seat.
            </p>
          </motion.article>
        </div>
      </main>
    </div>
  );
}
