import { useBusDispatch } from "@busly/react";
import { SlidersHorizontal } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { lifeEvents } from "@/game/events";
import { setLivenessNow, setSpeedNow } from "@/game/engine";
import { clampLiveness, clampSpeed } from "@/game/life";
import { getHud, subscribeHud } from "@/game/world";

function useHud() {
  return useSyncExternalStore(subscribeHud, getHud, getHud);
}

export function LatticeDock() {
  const hud = useHud();
  const bus = useBusDispatch(lifeEvents, { source: "lattice-ui" });
  const [open, setOpen] = useState(false);
  const stable = hud.stableAt === null ? "—" : String(hud.stableAt);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <section className="pointer-events-auto w-full max-w-md rounded-3xl border border-border bg-elevated p-4 text-foreground shadow-dock">
        <div className="flex items-baseline justify-between gap-3 text-sm text-muted">
          <span>{hud.master ? "Master" : "Portal"}</span>
          <span className="tabular-nums">
            {hud.windows} {hud.windows === 1 ? "window" : "windows"}
          </span>
        </div>

        <p className="mt-3 font-mono text-base tabular-nums">Generation: {hud.generation}</p>
        <p className="mt-1 font-mono text-base tabular-nums">Stable at {stable}</p>

        {!hud.linked && hud.windows > 1 ? (
          <p className="mt-2 text-sm text-muted">Syncing with the master window.</p>
        ) : null}

        {hud.master && open ? (
          <div id="lattice-controls" className="lattice-menu mt-4 flex flex-col gap-3">
            <label className="flex flex-col gap-1" htmlFor="lattice-speed">
              <span className="flex items-baseline justify-between text-sm">
                <span>Speed</span>
                <span className="font-mono text-muted tabular-nums">{hud.speed} / s</span>
              </span>
              <input
                id="lattice-speed"
                className="lattice-range"
                type="range"
                min={1}
                max={10}
                step={1}
                value={hud.speed}
                aria-valuemin={1}
                aria-valuemax={10}
                aria-valuenow={hud.speed}
                aria-valuetext={`${hud.speed} generations per second`}
                onChange={(event) => {
                  const speed = clampSpeed(Number(event.target.value));
                  setSpeedNow(speed);
                  bus.setSpeed({ speed });
                }}
              />
            </label>
            <p className="text-sm text-muted">1 is one generation a second. 10 is ten.</p>

            <label className="flex flex-col gap-1" htmlFor="lattice-liveness">
              <span className="flex items-baseline justify-between text-sm">
                <span>Liveness</span>
                <span className="font-mono text-muted tabular-nums">{hud.liveness}%</span>
              </span>
              <input
                id="lattice-liveness"
                className="lattice-range"
                type="range"
                min={1}
                max={100}
                step={1}
                value={hud.liveness}
                aria-valuemin={1}
                aria-valuemax={100}
                aria-valuenow={hud.liveness}
                aria-valuetext={`${hud.liveness} percent alive at the start`}
                onChange={(event) => {
                  const liveness = clampLiveness(Number(event.target.value));
                  setLivenessNow(liveness);
                  bus.setLiveness({ liveness });
                }}
              />
            </label>
            <p className="text-sm text-muted">Share of cells alive when a game starts. Applies on New game.</p>
          </div>
        ) : null}

        {hud.master ? (
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-transparent text-sm font-medium text-foreground transition-opacity duration-150 hover:opacity-80"
              aria-expanded={open}
              aria-controls="lattice-controls"
              onClick={() => setOpen((value) => !value)}
            >
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              Controls
            </button>
            <button
              type="button"
              className="inline-flex h-11 flex-1 items-center justify-center rounded-lg bg-accent text-sm font-medium text-accent-foreground transition-opacity duration-150 hover:opacity-90"
              onClick={() => bus.newGame({ speed: hud.speed, liveness: hud.liveness })}
            >
              New game
            </button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
