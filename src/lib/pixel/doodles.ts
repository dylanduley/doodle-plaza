// Seeded sample doodles drawn with the real engine (no image files).
import { type Bitmap, createBitmap, drawLine, setPixel } from "./bitmap";
import { CANVAS_HEIGHT, CANVAS_WIDTH, PAPER } from "./constants";

export const DOODLE_KINDS = ["frog", "cat", "garden"] as const;
export type DoodleKind = (typeof DOODLE_KINDS)[number];

const INK = 1;
const RED = 2;
const BLUE = 3;
const W = CANVAS_WIDTH;
const H = CANVAS_HEIGHT;

// Seeded random

export type Rng = {
  next: () => number;
  int: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
  chance: (p: number) => boolean;
};

export function rng(seed: number): Rng {
  let a = seed >>> 0 || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => Math.floor(next() * (max - min + 1)) + min,
    pick: (items) => items[Math.floor(next() * items.length)],
    chance: (p) => next() < p,
  };
}

// Shapes

export function fillEllipse(b: Bitmap, cx: number, cy: number, rx: number, ry: number, c: number) {
  for (let y = -ry; y <= ry; y++) {
    for (let x = -rx; x <= rx; x++) {
      if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1.05) setPixel(b, cx + x, cy + y, c);
    }
  }
}

export const fillCircle = (b: Bitmap, cx: number, cy: number, r: number, c: number) =>
  fillEllipse(b, cx, cy, r, r, c);

// Ellipse with an outline of thickness t
export function ringEllipse(
  b: Bitmap,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  t = 2,
  c = INK,
  inside = PAPER,
) {
  fillEllipse(b, cx, cy, rx, ry, c);
  fillEllipse(b, cx, cy, rx - t, ry - t, inside);
}

export function fillTriangle(
  b: Bitmap,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  c: number,
) {
  const minX = Math.floor(Math.min(x0, x1, x2));
  const maxX = Math.ceil(Math.max(x0, x1, x2));
  const minY = Math.floor(Math.min(y0, y1, y2));
  const maxY = Math.ceil(Math.max(y0, y1, y2));
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const w0 = (x1 - x0) * (py - y0) - (px - x0) * (y1 - y0);
      const w1 = (x2 - x1) * (py - y1) - (px - x1) * (y2 - y1);
      const w2 = (x0 - x2) * (py - y2) - (px - x2) * (y0 - y2);
      if ((w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0)) setPixel(b, x, y, c);
    }
  }
}

export function triangleOutline(
  b: Bitmap,
  pts: [number, number, number, number, number, number],
  c = INK,
  inside = PAPER,
  size = 2,
) {
  const [x0, y0, x1, y1, x2, y2] = pts;
  fillTriangle(b, x0, y0, x1, y1, x2, y2, inside);
  drawLine(b, x0, y0, x1, y1, size, c);
  drawLine(b, x1, y1, x2, y2, size, c);
  drawLine(b, x2, y2, x0, y0, size, c);
}

export function curve(b: Bitmap, x0: number, x1: number, f: (x: number) => number, size: number, c: number) {
  let px = x0;
  let py = f(x0);
  for (let x = x0 + 1; x <= x1; x++) {
    const y = f(x);
    drawLine(b, px, py, x, y, size, c);
    px = x;
    py = y;
  }
}

export function sparkle(b: Bitmap, x: number, y: number, c: number) {
  drawLine(b, x - 2, y, x + 2, y, 1, c);
  drawLine(b, x, y - 2, x, y + 2, 1, c);
}

function ground(b: Bitmap, y: number, r: Rng) {
  drawLine(b, 0, y, W - 1, y, 2, INK);
  for (let i = 0; i < 26; i++) {
    const x = r.int(2, W - 3);
    drawLine(b, x, y - 1, x - 2, y - 5, 1, INK);
    drawLine(b, x, y - 1, x + 2, y - 4, 1, INK);
  }
}

// Doodles

function frog(b: Bitmap, r: Rng) {
  ground(b, H - 14, r);
  const cx = r.int(110, 210);
  ringEllipse(b, cx, 82, 40, 22, 3);
  for (const side of [-1, 1]) {
    ringEllipse(b, cx + side * 20, 58, 11, 11, 3);
    fillCircle(b, cx + side * 20 + r.int(-2, 2), 59, 4, INK);
    fillCircle(b, cx + side * 30, 88, 4, RED);
  }
  curve(b, cx - 16, cx + 16, (x) => 80 + Math.round((256 - (x - cx) ** 2) / 45), 2, INK);
  const fx = cx + r.pick([-1, 1]) * r.int(70, 110);
  const fy = r.int(18, 40);
  fillEllipse(b, fx - 3, fy - 3, 3, 2, BLUE);
  fillEllipse(b, fx + 3, fy - 3, 3, 2, BLUE);
  fillCircle(b, fx, fy, 2, INK);
  for (let i = 0; i < 6; i++) setPixel(b, fx + 6 + i * 3, fy + (i % 2 ? 2 : -1), INK);
}

function cat(b: Bitmap, r: Rng) {
  const cx = r.int(100, 220);
  const cy = 70;
  triangleOutline(b, [cx - 38, cy - 8, cx - 30, cy - 44, cx - 8, cy - 26], INK, PAPER, 3);
  triangleOutline(b, [cx + 38, cy - 8, cx + 30, cy - 44, cx + 8, cy - 26], INK, PAPER, 3);
  ringEllipse(b, cx, cy, 42, 32, 3);
  for (const side of [-1, 1]) {
    fillEllipse(b, cx + side * 16, cy - 4, 5, 7, INK);
    setPixel(b, cx + side * 16 - 2, cy - 7, PAPER);
    setPixel(b, cx + side * 16 - 1, cy - 7, PAPER);
    for (let i = 0; i < 3; i++) {
      drawLine(b, cx + side * 22, cy + 8 + i * 4, cx + side * 52, cy + 4 + i * 6, 1, INK);
    }
    fillCircle(b, cx + side * 26, cy + 10, 4, RED);
  }
  fillTriangle(b, cx - 5, cy + 6, cx + 5, cy + 6, cx, cy + 11, RED);
  // "ω" mouth: two little U-shaped arcs
  for (const mid of [cx - 4.5, cx + 4.5]) {
    curve(b, Math.round(mid - 4.5), Math.round(mid + 4.5), (x) => cy + 12 + Math.round((20 - (x - mid) ** 2) / 5), 1, INK);
  }
  for (let i = 0; i < 3; i++) drawLine(b, cx - 6 + i * 6, cy - 30, cx - 6 + i * 6, cy - 22, 2, INK);
  for (let i = 0; i < 14; i++) {
    const x = r.int(4, W - 4);
    const y = r.int(4, H - 4);
    if (Math.abs(x - cx) > 60) sparkle(b, x, y, r.pick([BLUE, RED, INK]));
  }
}

function garden(b: Bitmap, r: Rng) {
  ground(b, H - 10, r);
  const sun = r.int(20, 60);
  ringEllipse(b, sun, 22, 12, 12, 2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    drawLine(b, sun + Math.cos(a) * 16, 22 + Math.sin(a) * 16, sun + Math.cos(a) * 21, 22 + Math.sin(a) * 21, 2, INK);
  }
  const count = r.int(4, 6);
  for (let i = 0; i < count; i++) {
    const x = 90 + Math.round((i + 0.5) * (200 / count)) + r.int(-6, 6);
    const top = r.int(36, 64);
    const sway = r.int(-6, 6);
    drawLine(b, x, H - 11, x + sway, top, 2, INK);
    const petal = r.pick([RED, BLUE]);
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      fillCircle(b, x + sway + Math.round(Math.cos(a) * 8), top + Math.round(Math.sin(a) * 8), 5, petal);
    }
    fillCircle(b, x + sway, top, 4, INK);
  }
}

const GENERATORS: Record<DoodleKind, (b: Bitmap, r: Rng) => void> = {
  frog,
  cat,
  garden,
};

export function generateDoodle(kind: DoodleKind, seed: number): Bitmap {
  const b = createBitmap(W, H, PAPER);
  GENERATORS[kind](b, rng(seed));
  return b;
}
