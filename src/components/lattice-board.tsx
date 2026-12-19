import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { frame, flushPaint, getPeers, getSelfId, queuePaint, startEngine } from "@/game/engine";
import { cellKey, cellXY } from "@/game/life";
import { CELL, cellIndex, readViewport } from "@/game/screen";
import { world } from "@/game/world";

function paintColors() {
  const style = getComputedStyle(document.documentElement);
  const bg = style.getPropertyValue("--color-background").trim() || "#0a0a0b";
  const cell = style.getPropertyValue("--color-cell").trim() || "#e6e7eb";
  return { bg, cell };
}

function draw(canvas: HTMLCanvasElement, colors: { bg: string; cell: string }) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (w < 2 || h < 2) return;
  const bw = Math.max(1, Math.round(w * dpr));
  const bh = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, w, h);

  const vp = world.viewport;
  ctx.beginPath();
  ctx.strokeStyle = "rgba(244,244,245,0.06)";
  ctx.lineWidth = 1;
  const x0 = Math.floor(vp.x / CELL) * CELL - vp.x;
  const y0 = Math.floor(vp.y / CELL) * CELL - vp.y;
  for (let x = x0; x <= w; x += CELL) {
    const px = Math.round(x) + 0.5;
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
  }
  for (let y = y0; y <= h; y += CELL) {
    const py = Math.round(y) + 0.5;
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
  }
  ctx.stroke();

  ctx.beginPath();
  ctx.fillStyle = colors.cell;
  const minX = vp.x - CELL;
  const maxX = vp.x + w + CELL;
  const minY = vp.y - CELL;
  const maxY = vp.y + h + CELL;
  for (const key of world.cells) {
    const [x, y] = cellXY(key);
    const sx = x * CELL;
    const sy = y * CELL;
    if (sx > maxX || sy > maxY || sx + CELL < minX || sy + CELL < minY) continue;
    ctx.rect(sx - vp.x + 1, sy - vp.y + 1, CELL - 2, CELL - 2);
  }
  ctx.fill();

  const self = getSelfId();
  ctx.lineWidth = 1;
  ctx.font = "500 12px Avenir Next, Segoe UI, sans-serif";
  for (const peer of getPeers()) {
    if (peer.id === self || peer.viewport.w < 2 || peer.viewport.h < 2) continue;
    const left = peer.viewport.x - vp.x;
    const top = peer.viewport.y - vp.y;
    if (left > w || top > h || left + peer.viewport.w < 0 || top + peer.viewport.h < 0) continue;
    ctx.strokeStyle = "rgba(244,244,245,0.38)";
    ctx.strokeRect(Math.round(left) + 0.5, Math.round(top) + 0.5, Math.max(0, peer.viewport.w - 1), Math.max(0, peer.viewport.h - 1));
    ctx.fillStyle = "rgba(244,244,245,0.72)";
    const labelX = Math.min(Math.max(8, left + 8), w - 72);
    const labelY = Math.min(Math.max(16, top + 18), h - 8);
    ctx.fillText("Portal", labelX, labelY);
  }
}

export function LatticeBoard() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stroke = useRef<boolean | null>(null);

  useEffect(() => {
    const stop = startEngine();
    const canvas = canvasRef.current;
    let raf = 0;
    let last = performance.now();
    const colors = paintColors();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      world.viewport = readViewport();
      frame(dt);
      if (canvas && !document.hidden) draw(canvas, colors);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      stop();
    };
  }, []);

  function cellFromEvent(event: ReactPointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const vp = readViewport();
    return cellIndex(vp.x, vp.y, event.clientX - rect.left, event.clientY - rect.top);
  }

  function pointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0 && event.button !== 2) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const { x, y } = cellFromEvent(event);
    const key = cellKey(x, y);
    const alive = event.button === 2 || event.altKey ? false : !world.cells.has(key);
    stroke.current = alive;
    queuePaint(key, alive);
    flushPaint();
  }

  function pointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (stroke.current === null) return;
    const { x, y } = cellFromEvent(event);
    queuePaint(cellKey(x, y), stroke.current);
  }

  function pointerUp() {
    stroke.current = null;
    flushPaint();
  }

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full touch-none"
      aria-label="Game of Life board. Click or drag to draw cells."
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={pointerUp}
      onPointerCancel={pointerUp}
      onContextMenu={(event) => event.preventDefault()}
    />
  );
}
