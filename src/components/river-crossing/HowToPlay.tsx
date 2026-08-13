"use client";

import { AnimatePresence, motion } from "framer-motion";

export function HowToPlay({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-[1.75rem] bg-[#f3ebe0] p-6 text-teal-950 shadow-2xl"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-teal-800/60">
              How to play
            </p>
            <h2 className="font-display mt-2 text-3xl">Sinking Stones</h2>
            <div className="mt-5 space-y-4 text-sm leading-relaxed text-teal-950/80">
              <Rule
                title="Banks"
                body="Gold starts on the west bank and walks right. Teal starts on the east bank and walks left. Board is 4 rows × 5 columns."
              />
              <Rule
                title="Trap phase"
                body="Secretly hide a sinking stone on the column your rival is about to enter (pick one of the 4 stones), then confirm."
              />
              <Rule
                title="Last-column double sink"
                body="If your rival is on their 4th stone (one step from winning), you may sink 1 or 2 stones. They see that you set 2, but not which ones."
              />
              <Rule
                title="Step phase"
                body="They pick a stone in that column. Safe: they stay, then they hide a trap for you. Hit: they wash back, then they hide a trap for you."
              />
              <Rule
                title="Win"
                body="First player to stand safely through all 5 columns and reach the far bank wins. Rooms expire after 60 minutes."
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 w-full rounded-2xl bg-teal-900 px-4 py-3.5 text-sm font-semibold text-amber-100"
            >
              Back to the river
            </button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function Rule({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl bg-white/55 px-4 py-3">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-teal-800/70">
        {title}
      </p>
      <p className="mt-1">{body}</p>
    </div>
  );
}
