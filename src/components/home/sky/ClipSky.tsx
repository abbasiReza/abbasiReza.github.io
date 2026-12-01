'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { OPENING_MS, SEEN_AT, SKY, clampDt, labelAnchor, openingMix, pickFacingPair, sighting } from '@/lib/sky';
import { createScene, drawSky, geometry, place, type Ink, type Point, type SkyClientPair, type View } from './drawSky';

type SkyState = 'opening' | 'turning' | 'paused' | 'still' | 'offscreen';

interface Controls {
  setPaused(paused: boolean): void;
  turn(delta: number): void;
  revealNext(): void;
  redraw(): void;
}

const TURN_PER_SECOND = (2 * Math.PI) / SKY.turnSeconds;
const KEY_TURN = 0.15;
const DRAG_TURN = 0.008;
const HOVER_PX = 16;
const FIRST_REVEAL_AFTER_MS = 600;
const CARD_OFFSET = 64;
const CARD_HALF = 36;
const PILL_OFFSET = 22;
const EDGE = 8;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

function shuffled(count: number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** "#b51f1f" → "181,31,31". */
function rgbOf(hex: string, fallback: string): string {
  const match = hex.trim().match(/^#([0-9a-f]{6})$/i);
  if (!match) return fallback;
  const n = parseInt(match[1], 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

/** The page's ink and accent colours, so the figure follows the light and dark themes. */
function readInk(): Ink {
  const style = getComputedStyle(document.documentElement);
  return {
    ink: rgbOf(style.getPropertyValue('--foreground'), '23,22,15'),
    accent: rgbOf(style.getPropertyValue('--accent'), '181,31,31'),
  };
}

interface ClipSkyProps {
  pairs: SkyClientPair[];
  /** The server-rendered still globe, shown until the canvas has drawn (and without JavaScript). */
  children: ReactNode;
}

/** Fig. 1, the CLIP sky: a turning globe of photo and caption stars, revealing one pair at a time. */
export default function ClipSky({ pairs, children }: ClipSkyProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const photoFailedRef = useRef(false);
  const controls = useRef<Controls | null>(null);
  const [interactive, setInteractive] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [paused, setPaused] = useState(false);
  const [revealed, setRevealed] = useState<number | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!stage || !canvas || !ctx) return;

    const scene = createScene(pairs);
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const s = {
      yaw: SKY.initialYaw as number,
      elapsed: 0,
      sinceReveal: SKY.revealEveryMs - FIRST_REVEAL_AFTER_MS,
      order: shuffled(pairs.length),
      next: 0,
      lit: null as number | null,
      hover: null as number | null,
      pointer: null as Point | null,
      drag: null as { x: number; yaw: number } | null,
      paused: false,
      visible: true,
      seen: false,
      reduced: reducedQuery.matches,
      colours: readInk(),
      width: 0,
      height: 0,
      dpr: 1,
      frame: 0,
      last: 0,
      looping: false,
      pending: false,
      firstDraw: true,
    };

    // Nothing moves until the figure is seen (the opening waits for it), so until then nothing is redrawn either.
    const animating = () => !s.reduced && !s.paused && s.visible && s.seen;
    const syncState = () => {
      const state: SkyState = s.reduced
        ? 'still'
        : s.paused
          ? 'paused'
          : !s.visible
            ? 'offscreen'
            : s.elapsed < OPENING_MS
              ? 'opening'
              : 'turning';
      if (stage.dataset.state !== state) stage.dataset.state = state;
    };

    const view = (): View => ({
      width: s.width,
      height: s.height,
      dpr: s.dpr,
      yaw: s.yaw,
      pitch: SKY.initialPitch,
      mix: s.reduced ? 1 : openingMix(s.elapsed),
      lit: s.lit,
      colours: s.colours,
      leaders: [],
    });

    const isFacing = (pair: number) => {
      const v = view();
      return place(scene.stars[2 * pair], v).depth > SKY.facingZ && place(scene.stars[2 * pair + 1], v).depth > SKY.facingZ;
    };

    const reveal = (pair: number, viaKeyboard: boolean) => {
      s.sinceReveal = 0;
      if (viaKeyboard) setAnnouncement(pairs[pair].caption);
      // The lit pair again (lit by the mouse, then picked next): its card stays as it is, a failed photo included.
      if (pair === s.lit) return;
      s.lit = pair;
      photoFailedRef.current = false;
      setRevealed(pair);
      setPhotoFailed(false);
      const following = s.order[s.next];
      if (following !== undefined) new Image().src = pairs[following].photo;
    };

    const revealNext = (viaKeyboard: boolean) => {
      const pick = pickFacingPair(s.order, s.next, isFacing);
      s.next = pick.next;
      if (pick.pair !== null) reveal(pick.pair, viaKeyboard);
    };

    const nearestPair = ({ x, y }: Point): number | null => {
      const v = view();
      let best: number | null = null;
      let bestDistance = HOVER_PX;
      for (const star of scene.stars) {
        const at = place(star, v);
        const distance = Math.hypot(at.x - x, at.y - y);
        if (at.depth > 0 && distance < bestDistance) {
          bestDistance = distance;
          best = star.pair;
        }
      }
      return best;
    };

    /** The pointer may rest while the globe turns: re-check what it is over every frame. */
    const updateHover = () => {
      if (!s.pointer || s.drag) {
        s.hover = null;
        return;
      }
      const pair = nearestPair(s.pointer);
      if (pair !== null && pair !== s.lit) reveal(pair, false);
      s.hover = pair;
    };

    /** Places the photo card and caption pill beside their stars; returns the leader lines to draw. */
    const position = (v: View): View['leaders'] => {
      const card = cardRef.current;
      const pill = pillRef.current;
      if (s.lit === null || !card || !pill) return [];
      const { cx, cy } = geometry(v.width, v.height);
      const centre = { x: cx, y: cy };
      const photo = place(scene.stars[2 * s.lit], v);
      const caption = place(scene.stars[2 * s.lit + 1], v);
      const cardAt = labelAnchor(photo, centre, CARD_OFFSET);
      const cardPoint: Point = {
        x: clamp(cardAt.x, CARD_HALF + EDGE, v.width - CARD_HALF - EDGE),
        y: clamp(cardAt.y, CARD_HALF + EDGE, v.height - CARD_HALF - EDGE),
      };
      card.style.transform = `translate(${cardPoint.x}px, ${cardPoint.y}px)`;
      const pillAt = labelAnchor(caption, centre, PILL_OFFSET);
      const width = pill.offsetWidth;
      const pillPoint: Point = {
        x: pillAt.side === 'right' ? clamp(pillAt.x, EDGE, v.width - width - EDGE) : clamp(pillAt.x, width + EDGE, v.width - EDGE),
        y: clamp(pillAt.y, 16, v.height - 16),
      };
      pill.style.transform = `translate(${pillPoint.x}px, ${pillPoint.y}px) translate(${pillAt.side === 'left' ? '-100%' : '0'}, -50%)`;
      const leaders: View['leaders'] = [{ from: caption, to: pillPoint, colour: 'accent' }];
      if (!photoFailedRef.current) leaders.push({ from: photo, to: cardPoint, colour: 'ink' });
      return leaders;
    };

    const draw = () => {
      if (!s.width || !s.height) return;
      const v = view();
      v.leaders = position(v);
      drawSky(ctx, scene, v);
      stage.dataset.yaw = s.yaw.toFixed(3);
      syncState();
      if (s.firstDraw) {
        s.firstDraw = false;
        setDrawn(true);
      }
    };

    const tick = (now: number) => {
      const dt = clampDt((now - s.last) / 1000);
      s.last = now;
      if (animating()) {
        // Until the figure is seen, the globe waits at its starting angle, where the opening is framed.
        if (s.seen) s.elapsed += dt * 1000;
        if (s.seen && !s.drag) s.yaw += TURN_PER_SECOND * dt;
        updateHover();
        if (s.elapsed >= OPENING_MS && s.hover === null) {
          s.sinceReveal += dt * 1000;
          if (s.sinceReveal >= SKY.revealEveryMs) revealNext(false);
        }
      }
      draw();
      if (animating()) {
        s.frame = requestAnimationFrame(tick);
      } else {
        s.looping = false;
      }
    };

    /** One frame for a change while the loop is stopped (paused, reduced motion, a drag or a key). */
    const requestDraw = () => {
      if (s.looping || s.pending) return;
      s.pending = true;
      requestAnimationFrame(() => {
        s.pending = false;
        draw();
      });
    };

    const refresh = () => {
      syncState();
      if (animating() && !s.looping) {
        s.looping = true;
        s.last = performance.now();
        s.frame = requestAnimationFrame(tick);
      } else {
        requestDraw();
      }
    };

    // Size: CSS size × device pixel ratio, re-measured on resize and when the ratio itself changes.
    let densityQuery: MediaQueryList | null = null;
    const watchDensity = () => {
      densityQuery?.removeEventListener('change', onDensityChange);
      densityQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      densityQuery.addEventListener('change', onDensityChange);
    };
    const resize = () => {
      s.dpr = Math.min(window.devicePixelRatio || 1, SKY.dprMax);
      s.width = canvas.clientWidth;
      s.height = canvas.clientHeight;
      canvas.width = Math.round(s.width * s.dpr);
      canvas.height = Math.round(s.height * s.dpr);
      requestDraw();
    };
    function onDensityChange() {
      resize();
      watchDensity();
    }

    const local = (event: PointerEvent): Point => {
      const box = canvas.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      s.drag = { x: event.clientX, yaw: s.yaw };
      canvas.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      if (s.drag) {
        s.yaw = s.drag.yaw + (event.clientX - s.drag.x) * DRAG_TURN;
        requestDraw();
        return;
      }
      if (event.pointerType !== 'mouse') return;
      s.pointer = local(event);
      updateHover();
      requestDraw();
    };
    const onUp = (event: PointerEvent) => {
      if (!s.drag) return;
      s.drag = null;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    };
    const onLeave = () => {
      s.pointer = null;
      s.hover = null;
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', onLeave);

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const visibility = new IntersectionObserver(
      (entries) => {
        const now = sighting(
          entries.map((entry) => ({
            isIntersecting: entry.isIntersecting,
            intersectionRatio: entry.intersectionRatio,
            shown: entry.intersectionRect.height,
            height: entry.boundingClientRect.height,
          })),
          window.innerHeight,
        );
        s.visible = now.visible;
        if (now.seen) s.seen = true;
        refresh();
      },
      { threshold: [0, 0.25, SEEN_AT, 0.75, 1] },
    );
    visibility.observe(stage);
    const onReducedChange = () => {
      s.reduced = reducedQuery.matches;
      refresh();
    };
    reducedQuery.addEventListener('change', onReducedChange);
    // The theme toggle swaps a class on <html>: re-read the ink and redraw.
    const themeObserver = new MutationObserver(() => {
      s.colours = readInk();
      requestDraw();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });

    controls.current = {
      setPaused: (value) => {
        s.paused = value;
        refresh();
      },
      turn: (delta) => {
        s.yaw += delta;
        requestDraw();
      },
      revealNext: () => {
        revealNext(true);
        requestDraw();
      },
      redraw: requestDraw,
    };

    resize();
    watchDensity();
    if (s.reduced) revealNext(false);
    setInteractive(true);
    refresh();

    return () => {
      cancelAnimationFrame(s.frame);
      s.looping = false;
      resizeObserver.disconnect();
      visibility.disconnect();
      themeObserver.disconnect();
      densityQuery?.removeEventListener('change', onDensityChange);
      reducedQuery.removeEventListener('change', onReducedChange);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      controls.current = null;
    };
  }, [pairs]);

  useEffect(() => {
    controls.current?.setPaused(paused);
  }, [paused]);

  // A newly revealed card or pill has to be placed once it exists, even while nothing animates.
  useEffect(() => {
    photoFailedRef.current = photoFailed;
    controls.current?.redraw();
  }, [revealed, photoFailed]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      controls.current?.turn(event.key === 'ArrowLeft' ? -KEY_TURN : KEY_TURN);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      controls.current?.revealNext();
    }
  };

  const pair = revealed === null ? null : pairs[revealed];

  return (
    <>
      <div
        ref={stageRef}
        data-clip-sky-stage
        data-state="still"
        data-yaw={SKY.initialYaw.toFixed(3)}
        data-revealed={pair?.id ?? ''}
        tabIndex={0}
        role="group"
        aria-label={`Fig. 1, the CLIP sky: ${pairs.length} photos and their captions. Drag, or press the left and right arrow keys, to turn the globe; press Enter to show another photo and its caption.`}
        onKeyDown={onKeyDown}
        className="relative aspect-square w-full rounded-lg"
      >
        {/* The canvas's first frame equals this still frame, so the swap is instant: a fade would ghost the stars. */}
        <div className={`h-full w-full ${drawn ? 'opacity-0' : ''}`}>{children}</div>
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
          style={{ touchAction: 'pan-y pinch-zoom' }}
        />
        {pair && (
          <div
            ref={cardRef}
            key={`card-${pair.id}`}
            data-sky-card
            hidden={photoFailed}
            className="sky-fade pointer-events-none absolute left-0 top-0 z-10 -ml-9 -mt-9 h-[72px] w-[72px] overflow-hidden rounded-[6px] border border-foreground/15 bg-card shadow-[0_8px_24px_rgba(23,22,15,0.18)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a 160 px thumbnail, loaded only when revealed */}
            <img
              src={pair.photo}
              alt=""
              width={72}
              height={72}
              onError={() => setPhotoFailed(true)}
              className="block h-full w-full object-cover"
            />
          </div>
        )}
        {pair && (
          <div
            ref={pillRef}
            key={`pill-${pair.id}`}
            data-sky-pill
            className="sky-fade pointer-events-none absolute left-0 top-0 z-10 whitespace-nowrap rounded-full bg-accent px-2.5 py-1 font-mono text-[0.75rem] text-background shadow-[0_2px_10px_rgba(23,22,15,0.2)]"
          >
            {pair.caption}
          </div>
        )}
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </div>
      <figcaption className="mt-2 flex items-start justify-between gap-4 font-mono text-[0.6875rem] tracking-[0.04em] text-muted">
        <span className="leading-relaxed">
          <span className="font-medium text-foreground">Fig. 1</span> · <span className="text-foreground">●</span> photo{' '}
          <span className="text-accent">●</span> caption · placed on a sphere by{' '}
          <span className="whitespace-nowrap">CLIP ViT-L/14</span>
          {interactive ? ' · drag to turn' : ''}
        </span>
        {interactive && (
          <button
            type="button"
            data-sky-pause
            onClick={() => setPaused((value) => !value)}
            className="shrink-0 rounded-full border border-rule px-3 py-1 font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-foreground transition-colors hover:border-accent hover:text-accent"
          >
            {paused ? 'Play' : 'Pause'}
          </button>
        )}
      </figcaption>
    </>
  );
}
