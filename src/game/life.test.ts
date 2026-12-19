import assert from "node:assert/strict";
import test from "node:test";
import { cellKey, cellXY, seedBoard, step } from "./life.ts";
import { CELL, cellIndex, contentOrigin } from "./screen.ts";

test("cell keys round-trip including negatives", () => {
  for (const [x, y] of [
    [0, 0],
    [-3, 5],
    [5, -8],
    [-20, -20],
    [400, -12],
  ] as const) {
    assert.deepEqual(cellXY(cellKey(x, y)), [x, y]);
  }
});

test("block is a still life", () => {
  const block = new Set([cellKey(0, 0), cellKey(1, 0), cellKey(0, 1), cellKey(1, 1)]);
  const result = step(block);
  assert.equal(result.changed, false);
  assert.equal(result.next.size, 4);
});

test("blinker oscillates and returns", () => {
  const horizontal = new Set([cellKey(0, 1), cellKey(1, 1), cellKey(2, 1)]);
  const vertical = step(horizontal);
  assert.equal(vertical.changed, true);
  assert.deepEqual(
    [...vertical.next].sort((a, b) => a - b),
    [cellKey(1, 0), cellKey(1, 1), cellKey(1, 2)].sort((a, b) => a - b),
  );
  const back = step(vertical.next);
  assert.deepEqual(
    [...back.next].sort((a, b) => a - b),
    [...horizontal].sort((a, b) => a - b),
  );
});

test("overlapping portals share a screen cell", () => {
  const screenX = 140;
  const screenY = 260;
  const a = contentOrigin({
    screenX: 100,
    screenY: 180,
    outerWidth: 800,
    outerHeight: 700,
    innerWidth: 800,
    innerHeight: 700,
  });
  const b = contentOrigin({
    screenX: 40,
    screenY: 120,
    outerWidth: 900,
    outerHeight: 800,
    innerWidth: 900,
    innerHeight: 800,
  });
  const cellA = cellIndex(a.x, a.y, screenX - a.x, screenY - a.y);
  const cellB = cellIndex(b.x, b.y, screenX - b.x, screenY - b.y);
  assert.deepEqual(cellA, cellB);
  assert.equal(cellA.x, Math.floor(screenX / CELL));
  assert.equal(cellA.y, Math.floor(screenY / CELL));
});

test("seed rolls an overlapped cell once", () => {
  const rolls: number[] = [];
  const random = () => {
    rolls.push(1);
    return 0;
  };
  const region = { x: 0, y: 0, w: CELL * 2, h: CELL * 2 };
  seedBoard([region, { ...region }], 100, random);
  const wide = (2 + 8 * 2) * (2 + 8 * 2);
  assert.equal(rolls.length, wide);
});
