import type { Metadata } from "next";
import { RiverCrossingApp } from "@/components/river-crossing/RiverCrossingApp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "River Crossing · Let's Play",
  description: "A 2-player real-time river crossing game with secret sinking stones.",
};

export default function RiverCrossingPage() {
  return (
    <div className="relative min-h-dvh">
      <div className="pointer-events-none absolute inset-0 river-flow" />
      <div className="relative z-10">
        <RiverCrossingApp />
      </div>
    </div>
  );
}
