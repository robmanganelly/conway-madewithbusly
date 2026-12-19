import { CELL, type Viewport } from "./screen.ts";

const BIAS = 1 << 20;
const STRIDE = 1 << 21;

export function cellKey(x: number, y: number): number {
  return (x + BIAS) * STRIDE + (y + BIAS);
}

export function cellXY(key: number): [number, number] {
  const x = Math.floor(key / STRIDE) - BIAS;
  const y = (key % STRIDE) - BIAS;
  return [x, y];
}

export function clampSpeed(n: number): number {
  if (!Number.isFinite(n)) return 5;
  return Math.min(10, Math.max(1, Math.round(n)));
}

export function clampLiveness(n: number): number {
  if (!Number.isFinite(n)) return 30;
  return Math.min(100, Math.max(1, Math.round(n)));
}

export type StepResult = {
  next: Set<number>;
  births: number[];
  deaths: number[];
  changed: boolean;
};

/** B3/S23 on an infinite sparse board. Does not mutate `alive`. */
export function step(alive: Set<number>): StepResult {
  const counts = new Map<number, number>();
  for (const key of alive) {
    const [x, y] = cellXY(key);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const neighbor = cellKey(x + dx, y + dy);
        counts.set(neighbor, (counts.get(neighbor) ?? 0) + 1);
      }
    }
  }

  const next = new Set<number>();
  const births: number[] = [];
  for (const [key, count] of counts) {
    const live = alive.has(key);
    if (count === 3 || (count === 2 && live)) {
      next.add(key);
      if (!live) births.push(key);
    }
  }

  const deaths: number[] = [];
  for (const key of alive) {
    if (!next.has(key)) deaths.push(key);
  }

  return { next, births, deaths, changed: births.length > 0 || deaths.length > 0 };
}

export function applyDelta(cells: Set<number>, births: number[], deaths: number[]) {
  for (const key of deaths) cells.delete(key);
  for (const key of births) cells.add(key);
}

export function applyPaint(cells: Set<number>, on: number[], off: number[]) {
  for (const key of off) cells.delete(key);
  for (const key of on) cells.add(key);
}

const SEED_MARGIN = 8;

/** Random soup over the union of portal rectangles. Overlaps are rolled once. */
export function seedBoard(
  regions: Viewport[],
  liveness: number,
  random: () => number = Math.random,
): Set<number> {
  const cells = new Set<number>();
  const seen = new Set<number>();
  const density = clampLiveness(liveness);
  for (const region of regions) {
    if (!Number.isFinite(region.x) || !Number.isFinite(region.y)) continue;
    if (region.w < 2 || region.h < 2 || region.w > 12000 || region.h > 12000) continue;
    const x0 = Math.floor(region.x / CELL) - SEED_MARGIN;
    const y0 = Math.floor(region.y / CELL) - SEED_MARGIN;
    const x1 = Math.ceil((region.x + region.w) / CELL) + SEED_MARGIN;
    const y1 = Math.ceil((region.y + region.h) / CELL) + SEED_MARGIN;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const key = cellKey(x, y);
        if (seen.has(key)) continue;
        seen.add(key);
        if (random() * 100 < density) cells.add(key);
      }
    }
  }
  return cells;
}
