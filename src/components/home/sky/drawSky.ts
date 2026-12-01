/**
 * Canvas drawing for Fig. 1, the CLIP sky: the globe and its grid in the page's ink, the photo stars
 * in ink and the caption stars in the accent colour, and the lit pair's arc. Same geometry as the
 * still SVG (StillGlobe): radius 1 inside ±GLOBE_VIEW, centred on the stage.
 */
import { GLOBE_VIEW, arcPoints, gapStart, project, rotate, slerp } from '@/lib/sky';
import type { SkyPair, Vec3 } from '@/lib/skyTypes';

export type SkyClientPair = Pick<SkyPair, 'id' | 'caption' | 'photo' | 'image' | 'text'>;

export interface Star {
  pair: number;
  kind: 'photo' | 'caption';
  final: Vec3;
  /** Where the opening pulls it: photos to the left, captions to the right (the modality gap). */
  apart: Vec3;
}

export interface Scene {
  /** Two per pair, in pair order: index 2·i is the photo, 2·i + 1 the caption. */
  stars: Star[];
  graticule: Vec3[][];
}

export interface Point {
  x: number;
  y: number;
}

/** "r,g,b" strings read from the page's --foreground and --accent tokens. */
export interface Ink {
  ink: string;
  accent: string;
}

export interface View {
  /** Stage size in CSS pixels. */
  width: number;
  height: number;
  dpr: number;
  yaw: number;
  pitch: number;
  /** 1 = every star at its real position, 0 = pulled apart (see openingMix). */
  mix: number;
  lit: number | null;
  colours: Ink;
  leaders: Array<{ from: Point; to: Point; colour: 'ink' | 'accent' }>;
}

const MERIDIANS = [0, 30, 60, 90, 120, 150];
const PARALLELS = [-60, -30, 0, 30, 60];
const SAMPLE_DEGREES = 6;

function onSphere(latitude: number, longitude: number): Vec3 {
  const lat = (latitude * Math.PI) / 180;
  const lon = (longitude * Math.PI) / 180;
  return [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
}

export function createScene(pairs: SkyClientPair[]): Scene {
  const circle = (point: (step: number) => Vec3) =>
    Array.from({ length: 360 / SAMPLE_DEGREES + 1 }, (_, i) => point(i * SAMPLE_DEGREES));
  return {
    stars: pairs.flatMap((pair, i): Star[] => [
      { pair: i, kind: 'photo', final: pair.image, apart: gapStart(pair.image, -1) },
      { pair: i, kind: 'caption', final: pair.text, apart: gapStart(pair.text, 1) },
    ]),
    graticule: [
      ...MERIDIANS.map((longitude) => circle((step) => onSphere(step - 180, longitude))),
      ...PARALLELS.map((latitude) => circle((step) => onSphere(latitude, step))),
    ],
  };
}

export function geometry(width: number, height: number): { cx: number; cy: number; radius: number } {
  return { cx: width / 2, cy: height / 2, radius: Math.min(width, height) / (2 * GLOBE_VIEW) };
}

function positionOf(star: Star, view: View): Vec3 {
  return view.mix >= 1 ? star.final : slerp(star.apart, star.final, view.mix);
}

/** Where a star is on screen right now (CSS px), and how near it is (+1 faces the viewer). */
export function place(star: Star, view: View): Point & { depth: number } {
  const { cx, cy, radius } = geometry(view.width, view.height);
  return project(rotate(positionOf(star, view), view.yaw, view.pitch), cx, cy, radius);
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
  ctx.strokeStyle = `rgba(${view.colours.ink},0.05)`;
  ctx.stroke(far);
  ctx.strokeStyle = `rgba(${view.colours.ink},0.12)`;
  ctx.stroke(near);
}

export function drawSky(ctx: CanvasRenderingContext2D, scene: Scene, view: View): void {
  const { width, height, dpr, colours } = view;
  const { cx, cy, radius } = geometry(width, height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  // A faint shaded disc and rim, like a globe drawn in a printed figure.
  const shade = ctx.createRadialGradient(cx - radius * 0.36, cy - radius * 0.44, radius * 0.08, cx, cy, radius);
  shade.addColorStop(0, `rgba(${colours.ink},0)`);
  shade.addColorStop(1, `rgba(${colours.ink},0.05)`);
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = `rgba(${colours.ink},0.2)`;
  ctx.stroke();
  drawGraticule(ctx, scene, view, cx, cy, radius);

  const placed = scene.stars.map((star) => ({ star, at: place(star, view) })).sort((a, b) => a.at.depth - b.at.depth);
  for (const { star, at } of placed) {
    const near = (at.depth + 1) / 2;
    const lit = star.pair === view.lit;
    const r = (star.kind === 'photo' ? 0.018 : 0.016) * radius * (0.55 + 0.6 * near) * (lit ? 1.8 : 1);
    const alpha = lit ? 1 : 0.15 + 0.8 * near;
    const rgb = star.kind === 'photo' ? colours.ink : colours.accent;
    ctx.fillStyle = `rgba(${rgb},${alpha * 0.12})`;
    ctx.beginPath();
    ctx.arc(at.x, at.y, r * 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(${rgb},${alpha})`;
    ctx.beginPath();
    ctx.arc(at.x, at.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (view.lit !== null) {
    const ends = [scene.stars[2 * view.lit], scene.stars[2 * view.lit + 1]].map((star) =>
      rotate(positionOf(star, view), view.yaw, view.pitch),
    );
    ctx.strokeStyle = `rgba(${colours.accent},0.85)`;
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
      ctx.strokeStyle = leader.colour === 'ink' ? `rgba(${colours.ink},0.45)` : `rgba(${colours.accent},0.6)`;
      ctx.beginPath();
      ctx.moveTo(leader.from.x, leader.from.y);
      ctx.lineTo(leader.to.x, leader.to.y);
      ctx.stroke();
    }
  }
}
