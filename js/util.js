// Small shared helpers for drawing.

// Seedable RNG (mulberry32) so captures are deterministic.
let _seed = (Math.random() * 2 ** 32) >>> 0;
export function seed(s) { _seed = s >>> 0; }
export function rand() {
  _seed = (_seed + 0x6d2b79f5) >>> 0;
  let t = _seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rrange = (a, b) => a + (b - a) * rand();

export const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const shade = (c, k) => (k >= 0
  ? [c[0] + (255 - c[0]) * k, c[1] + (255 - c[1]) * k, c[2] + (255 - c[2]) * k]
  : [c[0] * (1 + k), c[1] * (1 + k), c[2] * (1 + k)]);

export function rr(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 0.05, y + s * 0.3, x - s * 0.55, y + s * 0.02, x - s * 0.5, y - s * 0.22);
  ctx.bezierCurveTo(x - s * 0.46, y - s * 0.5, x - s * 0.08, y - s * 0.52, x, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.08, y - s * 0.52, x + s * 0.46, y - s * 0.5, x + s * 0.5, y - s * 0.22);
  ctx.bezierCurveTo(x + s * 0.55, y + s * 0.02, x + s * 0.05, y + s * 0.3, x, y + s * 0.35);
  ctx.closePath();
}

export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInQuad = (t) => t * t;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export const FONT = '"DotGothic16", "Hiragino Kaku Gothic ProN", "Yu Gothic", monospace';
