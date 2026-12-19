import { createFileRoute } from "@tanstack/react-router";
import { BusProvider } from "@busly/react";
import { LatticeBoard } from "@/components/lattice-board";
import { LatticeDock } from "@/components/lattice-dock";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <BusProvider source="lattice-ui">
      <main className="relative h-dvh w-full select-none overflow-hidden bg-background text-foreground">
        <LatticeBoard />
        <header className="pointer-events-none absolute top-0 left-0 z-10 max-w-sm p-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <h1 className="text-lg font-medium tracking-tight">Lattice</h1>
          <p className="mt-1 text-sm text-muted">Conway's Game of Life</p>
          <p className="mt-3 max-w-[36ch] text-sm leading-normal text-muted">
            Each window is a portal onto one infinite board. Move a window to slide the view. Overlap two
            and the cells match. The first window is master and runs the rules.
          </p>
        </header>
        <LatticeDock />
      </main>
    </BusProvider>
  );
}
