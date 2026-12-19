import type { Viewport } from "@/game/screen";

export type HudState = {
  generation: number;
  stableAt: number | null;
  speed: number;
  liveness: number;
  master: boolean;
  windows: number;
  alive: number;
  linked: boolean;
};

const INITIAL: HudState = {
  generation: 0,
  stableAt: null,
  speed: 5,
  liveness: 30,
  master: true,
  windows: 1,
  alive: 0,
  linked: false,
};

export const world = {
  gameId: 0,
  generation: 0,
  stableAt: null as number | null,
  speed: INITIAL.speed,
  liveness: INITIAL.liveness,
  isMaster: true,
  cells: new Set<number>(),
  viewport: { x: 0, y: 0, w: 0, h: 0 } as Viewport,
  authorityId: "",
};

let hud: HudState = INITIAL;
const subs = new Set<() => void>();

export function getHud(): HudState {
  return hud;
}

export function subscribeHud(cb: () => void): () => void {
  subs.add(cb);
  return () => {
    subs.delete(cb);
  };
}

export function publishHud(windows: number) {
  const next: HudState = {
    generation: world.generation,
    stableAt: world.stableAt,
    speed: world.speed,
    liveness: world.liveness,
    master: world.isMaster,
    windows,
    alive: world.cells.size,
    linked: world.gameId !== 0,
  };
  if (
    next.generation === hud.generation &&
    next.stableAt === hud.stableAt &&
    next.speed === hud.speed &&
    next.liveness === hud.liveness &&
    next.master === hud.master &&
    next.windows === hud.windows &&
    next.alive === hud.alive &&
    next.linked === hud.linked
  ) {
    return;
  }
  hud = next;
  for (const sub of subs) sub();
}

export function resetWorld() {
  world.gameId = 0;
  world.generation = 0;
  world.stableAt = null;
  world.speed = INITIAL.speed;
  world.liveness = INITIAL.liveness;
  world.isMaster = true;
  world.cells = new Set();
  world.viewport = { x: 0, y: 0, w: 0, h: 0 };
  world.authorityId = "";
  hud = { ...INITIAL };
  for (const sub of subs) sub();
}
