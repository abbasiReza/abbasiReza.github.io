import { GLOBE_VIEW, SKY, project, rotate } from '@/lib/sky';
import type { ClipSkyData, Vec3 } from '@/lib/skyTypes';

/**
 * A still frame of the CLIP sky as SVG: the globe, a few meridians and parallels, and one circle per
 * star, at the animation's starting angle, in the page's ink (photos) and accent (captions). Rendered on
 * the server, so Fig. 1 is never empty before (or without) JavaScript; the canvas (drawSky) draws the
 * same geometry, with the same weights, over it.
 */

const MERIDIANS = [0, 30, 60, 90, 120, 150];
const PARALLELS = [-60, -30, 0, 30, 60];
const SAMPLE_DEGREES = 10;

const round = (value: number) => Math.round(value * 10000) / 10000;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

function onSphere(latitude: number, longitude: number): Vec3 {
  const lat = toRadians(latitude);
  const lon = toRadians(longitude);
  return [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
}

/** Splits one graticule circle into runs on the near and far side of the globe. */
function runs(points: Vec3[]): Array<{ d: string; near: boolean }> {
  const projected = points.map((p) => project(rotate(p, SKY.initialYaw, SKY.initialPitch), 0, 0, 1));
  const out: Array<{ d: string; near: boolean }> = [];
  let current: { d: string; near: boolean } | null = null;
  projected.forEach((p, i) => {
    const near = p.depth >= 0;
    if (!current || current.near !== near) {
      const start = i > 0 ? projected[i - 1] : p;
      current = { d: `M${round(start.x)} ${round(start.y)}`, near };
      out.push(current);
    }
    current.d += `L${round(p.x)} ${round(p.y)}`;
  });
  return out;
}

function graticule(): Array<{ d: string; near: boolean }> {
  const circle = (point: (step: number) => Vec3) =>
    Array.from({ length: 360 / SAMPLE_DEGREES + 1 }, (_, i) => point(i * SAMPLE_DEGREES));
  return [
    ...MERIDIANS.flatMap((longitude) => runs(circle((step) => onSphere(step - 180, longitude)))),
    ...PARALLELS.flatMap((latitude) => runs(circle((step) => onSphere(latitude, step)))),
  ];
}

interface StillGlobeProps {
  data: ClipSkyData;
  /** Text alternative for the whole picture. */
  label: string;
}

export default function StillGlobe({ data, label }: StillGlobeProps) {
  const stars = data.pairs
    .flatMap((pair) => [
      { kind: 'photo' as const, at: rotate(pair.image, SKY.initialYaw, SKY.initialPitch) },
      { kind: 'caption' as const, at: rotate(pair.text, SKY.initialYaw, SKY.initialPitch) },
    ])
    .map((star) => ({ ...star, ...project(star.at, 0, 0, 1) }))
    .sort((a, b) => a.depth - b.depth);

  return (
    <svg
      viewBox={`${-GLOBE_VIEW} ${-GLOBE_VIEW} ${2 * GLOBE_VIEW} ${2 * GLOBE_VIEW}`}
      role="img"
      aria-label={label}
      className="block h-full w-full"
    >
      <defs>
        <radialGradient id="still-globe-fill" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" fx="-0.36" fy="-0.44">
          <stop offset="0" stopColor="var(--foreground)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--foreground)" stopOpacity="0.05" />
        </radialGradient>
      </defs>
      <circle r="1" fill="url(#still-globe-fill)" stroke="var(--foreground)" strokeOpacity="0.2" strokeWidth="0.005" />
      {graticule().map((segment, i) => (
        <path
          key={i}
          d={segment.d}
          fill="none"
          stroke="var(--foreground)"
          strokeOpacity={segment.near ? 0.12 : 0.05}
          strokeWidth="0.004"
        />
      ))}
      {stars.map((star, i) => {
        const near = (star.depth + 1) / 2;
        const radius = (star.kind === 'photo' ? 0.018 : 0.016) * (0.55 + 0.6 * near);
        const opacity = round(0.15 + 0.8 * near);
        const fill = star.kind === 'photo' ? 'var(--foreground)' : 'var(--accent)';
        return (
          <g key={i}>
            <circle cx={round(star.x)} cy={round(star.y)} r={round(radius * 2.8)} fill={fill} opacity={round(opacity * 0.12)} />
            <circle data-star={star.kind} cx={round(star.x)} cy={round(star.y)} r={round(radius)} fill={fill} opacity={opacity} />
          </g>
        );
      })}
    </svg>
  );
}
