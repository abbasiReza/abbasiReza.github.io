import { SKY, project, rotate } from '@/lib/sky';
import type { ClipSkyData, Vec3 } from '@/lib/skyTypes';

/**
 * A still frame of the CLIP sky as SVG: the globe, a few meridians and parallels, and one circle per
 * star, at the animation's starting angle. Rendered on the server, so the band is never empty before
 * (or without) JavaScript; the animated canvas draws the same geometry over it.
 */

const MERIDIANS = [0, 30, 60, 90, 120, 150];
const PARALLELS = [-60, -30, 0, 30, 60];
const SAMPLE_DEGREES = 10;
/** The globe's radius is 1; the view box leaves room for halos. Shared with the canvas. */
export const STILL_VIEW = 1.12;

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
      viewBox={`${-STILL_VIEW} ${-STILL_VIEW} ${2 * STILL_VIEW} ${2 * STILL_VIEW}`}
      role="img"
      aria-label={label}
      className="block h-full w-full"
    >
      <defs>
        <radialGradient id="still-globe-fill" cx="0.32" cy="0.28" r="0.85">
          <stop offset="0" stopColor="#5c68a0" stopOpacity="0.22" />
          <stop offset="1" stopColor="#1e2234" stopOpacity="0.06" />
        </radialGradient>
      </defs>
      <circle r="1" fill="url(#still-globe-fill)" stroke="var(--night-ink)" strokeOpacity="0.13" strokeWidth="0.006" />
      {graticule().map((segment, i) => (
        <path
          key={i}
          d={segment.d}
          fill="none"
          stroke="var(--night-ink)"
          strokeOpacity={segment.near ? 0.1 : 0.035}
          strokeWidth="0.005"
        />
      ))}
      {stars.map((star, i) => {
        const near = (star.depth + 1) / 2;
        const radius = (star.kind === 'photo' ? 0.018 : 0.016) * (0.55 + 0.6 * near);
        const opacity = round(0.18 + 0.82 * near);
        const fill = star.kind === 'photo' ? 'var(--night-star)' : 'var(--night-coral)';
        return (
          <g key={i}>
            <circle cx={round(star.x)} cy={round(star.y)} r={round(radius * 3.2)} fill={fill} opacity={round(opacity * 0.14)} />
            <circle data-star={star.kind} cx={round(star.x)} cy={round(star.y)} r={round(radius)} fill={fill} opacity={opacity} />
          </g>
        );
      })}
    </svg>
  );
}
