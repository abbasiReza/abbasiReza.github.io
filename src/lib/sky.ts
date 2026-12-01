/**
 * Sphere math for the homepage CLIP sky. Pure functions: no DOM, no randomness, so the server's
 * still frame and the client's animation agree, and everything here is unit-tested.
 */
import type { Vec3 } from './skyTypes';

/** Timings and limits from the design (plan/2026-12-01-clip-sky.md). */
export const SKY = {
  turnSeconds: 80,
  revealEveryMs: 4200,
  initialYaw: 0.6,
  initialPitch: 0.28,
  facingZ: 0.2,
  dprMax: 2,
} as const;

/** The globe's radius is 1; the still SVG and the canvas both span ±GLOBE_VIEW around the centre. */
export const GLOBE_VIEW = 1.12;

/** The opening: the stars pull apart from their real positions (the modality gap), hold, then merge back. */
export const OPENING_MS = 4000;
const OPENING_PULL_MS = 800;
const OPENING_HOLD_MS = 600;
const MAX_FRAME_SECONDS = 0.05;
const GAP_SHIFT = 2.4;
const GAP_SQUASH = 0.5;
/** Where the opening pulls each kind, seen from the starting angle: this far to the side, this far toward the viewer. */
const GAP_SIDE = 0.8;
const GAP_FRONT = 0.6;
const NEAR_CENTRE_PX = 30;

function normalise(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
}

/** Yaw about the vertical axis, then pitch about the horizontal axis. */
export function rotate(p: Vec3, yaw: number, pitch: number): Vec3 {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x = p[0] * cy + p[2] * sy;
  const z = -p[0] * sy + p[2] * cy;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  return [x, p[1] * cp - z * sp, p[1] * sp + z * cp];
}

/** The inverse of rotate: undo the pitch, then the yaw. */
function unrotate(p: Vec3, yaw: number, pitch: number): Vec3 {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y = p[1] * cp + p[2] * sp;
  const z = -p[1] * sp + p[2] * cp;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  return [p[0] * cy - z * sy, y, p[0] * sy + z * cy];
}

/** Orthographic projection: x to the right, y up (screen y grows down), depth = z (+1 faces the viewer). */
export function project(p: Vec3, cx: number, cy: number, radius: number): { x: number; y: number; depth: number } {
  return { x: cx + radius * p[0], y: cy - radius * p[1], depth: p[2] };
}

/** Spherical interpolation between two unit vectors. */
export function slerp(a: Vec3, b: Vec3, t: number): Vec3 {
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const theta = Math.acos(dot);
  const s = Math.sin(theta);
  if (theta < 1e-6 || s < 1e-9) {
    // Equal (or exactly opposite) ends: fall back to a normalised straight line.
    const mixed: Vec3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    return Math.hypot(...mixed) < 1e-9 ? a : normalise(mixed);
  }
  const wa = Math.sin((1 - t) * theta) / s;
  const wb = Math.sin(t * theta) / s;
  return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb];
}

/** segments + 1 points along the great-circle arc from a to b. */
export function arcPoints(a: Vec3, b: Vec3, segments: number): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, i) => slerp(a, b, i / segments));
}

/**
 * Where a star starts in the opening, as seen from the starting angle: photos (−1) in a cluster to the
 * front left, captions (+1) to the front right, each star keeping a little of its real position.
 */
export function gapStart(p: Vec3, side: -1 | 1): Vec3 {
  const pull = unrotate([side * GAP_SIDE, 0, GAP_FRONT], SKY.initialYaw, SKY.initialPitch);
  return normalise([
    pull[0] * GAP_SHIFT + p[0] * GAP_SQUASH,
    pull[1] * GAP_SHIFT + p[1] * GAP_SQUASH,
    pull[2] * GAP_SHIFT + p[2] * GAP_SQUASH,
  ]);
}

export function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/**
 * How far each star sits toward its real position during the opening: 1 at the start (matching the
 * still frame, so the hand-over never jumps), 0 while pulled apart, then back to 1 for good.
 */
export function openingMix(elapsedMs: number): number {
  if (elapsedMs <= 0) return 1;
  if (elapsedMs < OPENING_PULL_MS) return 1 - easeInOutCubic(elapsedMs / OPENING_PULL_MS);
  if (elapsedMs < OPENING_PULL_MS + OPENING_HOLD_MS) return 0;
  return easeInOutCubic((elapsedMs - OPENING_PULL_MS - OPENING_HOLD_MS) / (OPENING_MS - OPENING_PULL_MS - OPENING_HOLD_MS));
}

/** The opening starts once this share of the figure is on screen (of the window, for a figure taller than it). */
export const SEEN_AT = 0.55;

/** One IntersectionObserver report on the figure (heights in CSS px). */
export interface Sighting {
  isIntersecting: boolean;
  intersectionRatio: number;
  /** Height of the part on screen, and of the whole figure. */
  shown: number;
  height: number;
}

/**
 * Whether the figure is on screen, and whether enough of it shows to start the opening. Several reports
 * can arrive in one callback (a fast scroll while the page is busy), so the newest one decides.
 */
export function sighting(entries: Sighting[], windowHeight: number): { visible: boolean; seen: boolean } {
  const latest = entries[entries.length - 1];
  if (!latest) return { visible: false, seen: false };
  const wanted = SEEN_AT * Math.min(latest.height, windowHeight);
  return {
    visible: latest.isIntersecting,
    seen: latest.intersectionRatio >= SEEN_AT || (latest.isIntersecting && latest.shown >= wanted),
  };
}

/** Frame time in seconds, capped so a hidden tab or a dropped frame never makes the globe jump. */
export function clampDt(seconds: number): number {
  return Math.max(0, Math.min(MAX_FRAME_SECONDS, seconds));
}

/** The first pair in `order`, starting at index `from`, that faces the viewer; `next` is where to look next time. */
export function pickFacingPair(
  order: number[],
  from: number,
  isFacing: (pair: number) => boolean,
): { pair: number | null; next: number } {
  for (let k = 0; k < order.length; k += 1) {
    const index = (from + k) % order.length;
    if (isFacing(order[index])) {
      return { pair: order[index], next: (index + 1) % order.length };
    }
  }
  return { pair: null, next: from };
}

/** A label position pushed radially away from the globe's centre (up and to the right near the centre). */
export function labelAnchor(
  star: { x: number; y: number },
  center: { x: number; y: number },
  distance: number,
): { x: number; y: number; side: 'left' | 'right' } {
  const dx = star.x - center.x;
  const dy = star.y - center.y;
  const l = Math.hypot(dx, dy);
  if (l < NEAR_CENTRE_PX) {
    return { x: star.x + distance * Math.SQRT1_2, y: star.y - distance * Math.SQRT1_2, side: 'right' };
  }
  return { x: star.x + (dx / l) * distance, y: star.y + (dy / l) * distance, side: dx >= 0 ? 'right' : 'left' };
}
