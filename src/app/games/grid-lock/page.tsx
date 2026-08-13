import type { Metadata } from "next";
import { GridLockApp } from "@/components/grid-lock/GridLockApp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Grid Lock · Let's Play",
  description:
    "A 2-player real-time 6×6 grid game — move the shared pawn and burn tiles behind you.",
};

export default function GridLockPage() {
  return (
    <div className="relative min-h-dvh">
      <div className="pointer-events-none absolute inset-0 gridlock-haze" />
      <div className="relative z-10">
        <GridLockApp />
      </div>
    </div>
  );
}
