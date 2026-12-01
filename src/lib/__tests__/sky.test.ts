import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/lib/skyTypes';
import {
  SKY,
  arcPoints,
  clampDt,
  easeInOutCubic,
  gapStart,
  labelAnchor,
  OPENING_MS,
  openingMix,
  pickFacingPair,
  project,
  rotate,
  SEEN_AT,
  sighting,
  slerp,
} from '@/lib/sky';

const length = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);

function expectClose(actual: Vec3, expected: Vec3) {
  actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i], 9));
}

/** 20 reproducible unit vectors (a small LCG, so the test never depends on Math.random). */
function seededUnitVectors(count: number): Vec3[] {
  let state = 42;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state / 2 ** 32) * 2 - 1;
  };
  return Array.from({ length: count }, () => {
    const v: Vec3 = [next(), next(), next()];
    const l = length(v);
    return [v[0] / l, v[1] / l, v[2] / l];
  });
}

describe('rotate', () => {
  it('turns +x to −z for a quarter turn of yaw', () => {
    expectClose(rotate([1, 0, 0], Math.PI / 2, 0), [0, 0, -1]);
  });

  it('tips +y to +z for a quarter turn of pitch', () => {
    expectClose(rotate([0, 1, 0], 0, Math.PI / 2), [0, 0, 1]);
  });

  it('keeps vectors on the unit sphere', () => {
    for (const v of seededUnitVectors(20)) expect(length(rotate(v, 1.3, -0.7))).toBeCloseTo(1, 12);
  });
});

describe('project', () => {
  it('maps x to the right and y up onto the screen, keeping depth', () => {
    expect(project([0.5, 0.5, 0.2], 100, 100, 50)).toEqual({ x: 125, y: 75, depth: 0.2 });
  });
});

describe('slerp', () => {
  it('goes halfway between two axes along the sphere', () => {
    expectClose(slerp([1, 0, 0], [0, 1, 0], 0.5), [Math.SQRT1_2, Math.SQRT1_2, 0]);
  });

  it('returns the ends at t = 0 and t = 1, and a when both ends are equal', () => {
    const [a, b] = seededUnitVectors(2);
    expectClose(slerp(a, b, 0), a);
    expectClose(slerp(a, b, 1), b);
    expectClose(slerp(a, a, 0.3), a);
  });
});

describe('arcPoints', () => {
  it('samples segments + 1 points from a to b, all on the sphere', () => {
    const points = arcPoints([1, 0, 0], [0, 0, 1], 4);
    expect(points).toHaveLength(5);
    expectClose(points[0], [1, 0, 0]);
    expectClose(points[4], [0, 0, 1]);
    points.forEach((p) => expect(length(p)).toBeCloseTo(1, 12));
  });
});

describe('gapStart', () => {
  it('keeps every star on the unit sphere', () => {
    for (const v of seededUnitVectors(20)) {
      expect(length(gapStart(v, -1))).toBeCloseTo(1, 12);
      expect(length(gapStart(v, 1))).toBeCloseTo(1, 12);
    }
  });

  it('shows both kinds on the near side at the starting angle: photos left of centre, captions right', () => {
    for (const v of seededUnitVectors(20)) {
      const photo = project(rotate(gapStart(v, -1), SKY.initialYaw, SKY.initialPitch), 0, 0, 1);
      const caption = project(rotate(gapStart(v, 1), SKY.initialYaw, SKY.initialPitch), 0, 0, 1);
      expect(photo.x).toBeLessThan(-0.4);
      expect(caption.x).toBeGreaterThan(0.4);
      expect(photo.depth).toBeGreaterThan(0.2);
      expect(caption.depth).toBeGreaterThan(0.2);
    }
  });
});

describe('easeInOutCubic', () => {
  it('runs from 0 to 1 through 0.5, never going back', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
    let previous = 0;
    for (let t = 0; t <= 1; t += 0.05) {
      expect(easeInOutCubic(t)).toBeGreaterThanOrEqual(previous);
      previous = easeInOutCubic(t);
    }
  });
});

describe('openingMix', () => {
  it('starts at the real positions, pulls apart, holds, merges back, then stays however long the tab was away', () => {
    expect(openingMix(0)).toBe(1);
    expect(openingMix(800)).toBe(0);
    expect(openingMix(1100)).toBe(0);
    expect(openingMix(1400)).toBe(0);
    expect(openingMix(OPENING_MS)).toBe(1);
    expect(openingMix(9e9)).toBe(1);
  });

  it('never jumps, so the still frame can hand over to the canvas at any moment', () => {
    let previous = openingMix(0);
    for (let t = 10; t <= OPENING_MS + 500; t += 10) {
      expect(Math.abs(openingMix(t) - previous)).toBeLessThan(0.05);
      previous = openingMix(t);
    }
  });
});

describe('sighting', () => {
  const entry = (shown: number, height = 440) => ({ isIntersecting: shown > 0, intersectionRatio: shown / height, shown, height });

  it('lets the newest entry decide when several arrive in one callback', () => {
    expect(sighting([entry(110), entry(440)], 800)).toEqual({ visible: true, seen: true });
    expect(sighting([entry(440), entry(0)], 800)).toEqual({ visible: false, seen: false });
  });

  it('counts a quarter in view as visible but not yet seen, and 55% as seen', () => {
    expect(sighting([entry(110)], 800)).toEqual({ visible: true, seen: false });
    expect(sighting([entry(440 * SEEN_AT)], 800)).toEqual({ visible: true, seen: true });
  });

  it('counts a figure taller than the window as seen once it fills 55% of the window', () => {
    expect(sighting([entry(250, 1000)], 400)).toEqual({ visible: true, seen: true });
    expect(sighting([entry(200, 1000)], 400)).toEqual({ visible: true, seen: false });
  });
});

describe('clampDt', () => {
  it('caps a long gap between frames and ignores negative time', () => {
    expect(clampDt(60)).toBe(0.05);
    expect(clampDt(-1)).toBe(0);
    expect(clampDt(0.016)).toBe(0.016);
  });
});

describe('pickFacingPair', () => {
  it('skips pairs that face away', () => {
    expect(pickFacingPair([3, 1, 2], 0, (pair) => pair !== 3)).toEqual({ pair: 1, next: 2 });
  });

  it('wraps around the order', () => {
    expect(pickFacingPair([3, 1, 2], 2, () => true)).toEqual({ pair: 2, next: 0 });
  });

  it('returns null and keeps its place when nothing faces the viewer', () => {
    expect(pickFacingPair([3, 1, 2], 1, () => false)).toEqual({ pair: null, next: 1 });
  });
});

describe('labelAnchor', () => {
  it('pushes a label radially outward', () => {
    expect(labelAnchor({ x: 150, y: 100 }, { x: 100, y: 100 }, 30)).toEqual({ x: 180, y: 100, side: 'right' });
    expect(labelAnchor({ x: 50, y: 100 }, { x: 100, y: 100 }, 30)).toEqual({ x: 20, y: 100, side: 'left' });
  });

  it('goes up and to the right at 45° within 30 px of the centre', () => {
    const anchor = labelAnchor({ x: 110, y: 100 }, { x: 100, y: 100 }, 30);
    expect(anchor.x).toBeCloseTo(110 + 30 * Math.SQRT1_2);
    expect(anchor.y).toBeCloseTo(100 - 30 * Math.SQRT1_2);
    expect(anchor.side).toBe('right');
  });
});

describe('SKY', () => {
  it('pins the timings and limits from the spec', () => {
    expect(SKY).toEqual({ turnSeconds: 80, revealEveryMs: 4200, initialYaw: 0.6, initialPitch: 0.28, facingZ: 0.2, dprMax: 2 });
  });
});
