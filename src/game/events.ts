import { eventGroup, type } from "@busly/events";

export type Viewport = { x: number; y: number; w: number; h: number };

/** Cross-tab contract. Payloads stay structured-cloneable for BroadcastChannel. */
export const lifeEvents = eventGroup({
  source: "Lattice",
  events: {
    presence: type<{ id: string; openedAt: number; viewport: Viewport }>(),
    leave: type<{ id: string }>(),
    setSpeed: type<{ speed: number }>(),
    setLiveness: type<{ liveness: number }>(),
    newGame: type<{ speed: number; liveness: number }>(),
    snapshot: type<{
      openedAt: number;
      gameId: number;
      generation: number;
      stableAt: number | null;
      speed: number;
      liveness: number;
      cells: number[];
    }>(),
    advanced: type<{
      gameId: number;
      generation: number;
      births: number[];
      deaths: number[];
    }>(),
    stabilized: type<{ gameId: number; generation: number }>(),
    paintRequest: type<{ on: number[]; off: number[] }>(),
    paintApplied: type<{
      gameId: number;
      generation: number;
      on: number[];
      off: number[];
    }>(),
    requestSnapshot: type<{ id: string }>(),
  },
});
