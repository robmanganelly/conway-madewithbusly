/** CSS-pixel size of one cell. Shared by every window so overlap lines up. */
export const CELL = 20;

export type Viewport = { x: number; y: number; w: number; h: number };

export type WindowMetrics = {
  screenX: number;
  screenY: number;
  outerWidth: number;
  outerHeight: number;
  innerWidth: number;
  innerHeight: number;
};

/**
 * Content-viewport origin in screen CSS pixels.
 * Side borders split the extra width; the rest of the chrome sits on top.
 * Every window uses the same function, so shared screen pixels map to one cell.
 */
export function contentOrigin(m: WindowMetrics): { x: number; y: number } {
  const outerW = m.outerWidth > 0 ? m.outerWidth : m.innerWidth;
  const outerH = m.outerHeight > 0 ? m.outerHeight : m.innerHeight;
  const side = Math.max(0, outerW - m.innerWidth) / 2;
  const chromeY = Math.max(0, outerH - m.innerHeight - side);
  return {
    x: Math.round(m.screenX + side),
    y: Math.round(m.screenY + chromeY),
  };
}

export function cellIndex(originX: number, originY: number, localX: number, localY: number) {
  return {
    x: Math.floor((originX + localX) / CELL),
    y: Math.floor((originY + localY) / CELL),
  };
}

export function readViewport(): Viewport {
  const sx = Number.isFinite(window.screenX) ? window.screenX : window.screenLeft;
  const sy = Number.isFinite(window.screenY) ? window.screenY : window.screenTop;
  const origin = contentOrigin({
    screenX: sx || 0,
    screenY: sy || 0,
    outerWidth: window.outerWidth,
    outerHeight: window.outerHeight,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
  });
  return {
    x: origin.x,
    y: origin.y,
    w: window.innerWidth,
    h: window.innerHeight,
  };
}
