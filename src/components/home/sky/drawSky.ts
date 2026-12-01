/**
 * Canvas drawing for the CLIP sky: dust, the globe and its grid, the stars, and the lit pair's arc.
 * Same geometry as the still SVG (StillGlobe): radius 1 inside ±GLOBE_VIEW, centred on the stage.
 */
import { GLOBE_VIEW, arcPoints, gapStart, project, rotate, slerp } from '@/lib/sky';
import type { SkyPair, Vec3 } from '@/lib/skyTypes';

export type SkyClientPair = Pick<SkyPair, 'id' | 'caption' | 'photo' | 'image' | 'text'>;

export interface Star {
  pair: number;
  kind: 'photo' | 'caption';
  final: Vec3;
  /** Where the opening starts it: photos on the left, captions on the right. */
  start: Vec3;
}

interface Dust {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

export interface Scene {
  /** Two per pair, in pair order: index 2·i is the photo, 2·i + 1 the caption. */
  stars: Star[];
  dust: Dust[];
  graticule: Vec3[][];
}

export interface Point {
  x: number;
  y: number;
}

export interface View {
  /** Stage size in CSS pixels. */
  width: number;
  height: number;
  dpr: number;
  yaw: number;
  pitch: number;
  /** Opening progress, 0 → 1. */
  progress: number;
  /** Seconds, for the twinkle. */
  time: number;
  lit: number | null;
  leaders: Array<{ from: Point; to: Point; color: string }>;
}

const DUST = 70;
const MERIDIANS = [0, 30, 60, 90, 120, 150];
const PARALLELS = [-60, -30, 0, 30, 60];
const SAMPLE_DEGREES = 6;
const PHOTO_RGB = '244,238,226';
const CAPTION_RGB = '255,107,94';

function onSphere(latitude: number, longitude: number): Vec3 {
  const lat = (latitude * Math.PI) / 180;
  const lon = (longitude * Math.PI) / 180;
  return [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
}

export function createScene(pairs: SkyClientPair[], random: () => number): Scene {
  const circle = (point: (step: number) => Vec3) =>
    Array.from({ length: 360 / SAMPLE_DEGREES + 1 }, (_, i) => point(i * SAMPLE_DEGREES));
  return {
    stars: pairs.flatMap((pair, i): Star[] => [
      { pair: i, kind: 'photo', final: pair.image, start: gapStart(pair.image, -1) },
      { pair: i, kind: 'caption', final: pair.text, start: gapStart(pair.text, 1) },
    ]),
    dust: Array.from({ length: DUST }, () => ({
      x: random(),
      y: random(),
      r: 0.3 + random() * 0.9,
      phase: random() * Math.PI * 2,
      speed: 0.4 + random() * 1.1,
    })),
    graticule: [
      ...MERIDIANS.map((longitude) => circle((step) => onSphere(step - 180, longitude))),
      ...PARALLELS.map((latitude) => circle((step) => onSphere(latitude, step))),
    ],
  };
}

export function geometry(width: number, height: number): { cx: number; cy: number; radius: number } {
  return { cx: width / 2, cy: height / 2, radius: Math.min(width, height) / (2 * GLOBE_VIEW) };
}

/** Where a star is on screen right now (CSS px), and how near it is (+1 faces the viewer). */
export function place(star: Star, view: View): Point & { depth: number } {
  const { cx, cy, radius } = geometry(view.width, view.height);
  const at = view.progress >= 1 ? star.final : slerp(star.start, star.final, view.progress);
  return project(rotate(at, view.yaw, view.pitch), cx, cy, radius);
}

function drawGraticule(ctx: CanvasRenderingContext2D, scene: Scene, view: View, cx: number, cy: number, radius: number) {
  const near = new Path2D();
  const far = new Path2D();
  for (const line of scene.graticule) {
    let previous: ReturnType<typeof project> | null = null;
    for (const point of line) {
      const current = project(rotate(point, view.yaw, view.pitch), cx, cy, radius);
      if (previous) {
        const path = (previous.depth + current.depth) / 2 >= 0 ? near : far;
        path.moveTo(previous.x, previous.y);
        path.lineTo(current.x, current.y);
      }
      previous = current;
    }
  }
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = 'rgba(236,234,228,0.035)';
  ctx.stroke(far);
  ctx.strokeStyle = 'rgba(236,234,228,0.1)';
  ctx.stroke(near);
}

export function drawSky(ctx: CanvasRenderingContext2D, scene: Scene, view: View): void {
  const { width, height, dpr } = view;
  const { cx, cy, radius } = geometry(width, height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  for (const dust of scene.dust) {
    const alpha = Math.max(0.05, 0.18 + 0.2 * Math.sin(view.time * dust.speed + dust.phase));
    ctx.fillStyle = `rgba(${PHOTO_RGB},${alpha})`;
    ctx.beginPath();
    ctx.arc(dust.x * width, dust.y * height, dust.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const fill = ctx.createRadialGradient(cx - radius * 0.36, cy - radius * 0.44, radius * 0.08, cx, cy, radius);
  fill.addColorStop(0, 'rgba(92,104,160,0.22)');
  fill.addColorStop(1, 'rgba(30,34,52,0.06)');
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(236,234,228,0.13)';
  ctx.stroke();
  drawGraticule(ctx, scene, view, cx, cy, radius);

  const placed = scene.stars.map((star) => ({ star, at: place(star, view) })).sort((a, b) => a.at.depth - b.at.depth);
  for (const { star, at } of placed) {
    const near = (at.depth + 1) / 2;
    const lit = star.pair === view.lit;
    const r = (star.kind === 'photo' ? 0.018 : 0.016) * radius * (0.55 + 0.6 * near) * (lit ? 1.8 : 1);
    const alpha = lit ? 1 : 0.18 + 0.82 * near;
    const rgb = star.kind === 'photo' ? PHOTO_RGB : CAPTION_RGB;
    ctx.fillStyle = `rgba(${rgb},${alpha * 0.14})`;
    ctx.beginPath();
    ctx.arc(at.x, at.y, r * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(${rgb},${alpha})`;
    ctx.beginPath();
    ctx.arc(at.x, at.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (view.lit !== null) {
    const ends = [scene.stars[2 * view.lit], scene.stars[2 * view.lit + 1]].map((star) =>
      rotate(view.progress >= 1 ? star.final : slerp(star.start, star.final, view.progress), view.yaw, view.pitch),
    );
    ctx.strokeStyle = 'rgba(255,107,94,0.85)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    arcPoints(ends[0], ends[1], 28).forEach((point, i) => {
      const p = project(point, cx, cy, radius);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.lineWidth = 1;
    for (const leader of view.leaders) {
      ctx.strokeStyle = leader.color;
      ctx.beginPath();
      ctx.moveTo(leader.from.x, leader.from.y);
      ctx.lineTo(leader.to.x, leader.to.y);
      ctx.stroke();
    }
  }
}
