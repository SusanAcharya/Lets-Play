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
            className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-[1.75rem] bg-[#e8eef4] p-6 text-slate-900 shadow-2xl"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-600/70">
              How to play
            </p>
            <h2 className="font-display mt-2 text-3xl">Grid Lock</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700/80">
              A two-player elimination game. You share one pawn on a shrinking
              board — every move burns the tile you leave behind.
            </p>

            <div className="mt-5 space-y-3 text-sm leading-relaxed text-slate-800/85">
              <Rule
                title="The board"
                body="Play happens on a 6×6 grid (36 cells). Every cell starts ACTIVE (safe). The Lockwalker begins in the top-left corner. There are no separate pieces — both of you move the same character."
              />
              <Rule
                title="Starting a match"
                body="Ember (Player 1) creates a room and gets a 6-character code. Glacier (Player 2) joins with that code. Ember always takes the first turn. Rooms expire after 60 minutes."
              />
              <Rule
                title="Shared pawn"
                body="One Lockwalker sits on the board — both of you move the same character. Ember goes first; Glacier answers."
              />
              <Rule
                title="On your turn"
                body="You must move the shared pawn in a straight line — up, down, left, or right — by exactly 1, 2, or 3 spaces. Diagonal moves are never allowed. You cannot stay put; a move is required if one exists."
              />
              <Rule
                title="Path rules"
                body="The destination and every cell you travel through must be ACTIVE and on the board. You cannot step onto a DESTROYED (void) tile, and you cannot jump over one either. If a burned tile blocks a line, that longer jump is illegal — shorter jumps on a clear path may still be fine."
              />
              <Rule
                title="Burning tiles"
                body="As soon as the pawn leaves its current cell, that cell becomes permanently DESTROYED. Intermediate cells you pass through on a multi-space jump stay ACTIVE — only the cell you left burns. Destroyed tiles never return."
              />
              <Rule
                title="How the board shrinks"
                body="Each successful move removes one more tile from the board. Early on you have room to roam; later the safe paths vanish. Good play is about cutting off escapes, not just moving far."
              />
              <Rule
                title="Winning & losing"
                body="At the start of a player’s turn, if they have zero legal moves (every direction is blocked by the edge of the board or destroyed tiles), they lose immediately. The player who made the last legal move wins."
              />
              <Rule
                title="How to make a move"
                body="When it is your turn, legal destinations light up. Tap one highlighted cell (1–3 spaces away in a straight line), then confirm. Your rival sees the Lockwalker move and the burned tile in real time."
              />
              <Rule
                title="Strategy tips"
                body="Push the Lockwalker toward edges and corners to limit future options. Leave your rival with only short hops into dead ends. Watch which lines stay open — a long jump today can burn the only escape you need tomorrow."
              />
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-6 w-full rounded-2xl bg-slate-900 px-4 py-3.5 text-sm font-semibold text-amber-100"
            >
              Back to the grid
            </button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function Rule({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl bg-white/70 px-4 py-3">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-600/75">
        {title}
      </p>
      <p className="mt-1">{body}</p>
    </div>
  );
}
