"use client";

import { createContext, useContext, useEffect, useRef } from "react";
import type { RefObject } from "react";
import type { FitOpts, StageBox, StageOpts, Wall } from "./wall";

export const WallCtx = createContext<Wall | null>(null);

export function useWall(): Wall {
  const w = useContext(WallCtx);
  if (!w) throw new Error("SHED: a cut was rendered outside the wall.");
  return w;
}

/** A hole in the plaster. Nothing more than an element that knows its count. */
export function useCut<T extends HTMLElement>(
  cycle: number,
  ampY = 0.3,
  ampX = 0,
  fixed = false,
  tag = "",
) {
  const wall = useWall();
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return wall.addCut(el, { cycle, ampY, ampX, fixed, tag: tag || undefined });
  }, [wall, cycle, ampY, ampX, fixed, tag]);
  return ref;
}

/**
 * A hole the size of the screen.
 *
 * It never drifts, because at this size there is nowhere to drift to: the
 * photograph is cover-fitted to the viewport, so a viewport-sized cut is
 * exactly as big as the image and any offset at all would run off the edge of
 * it. It also takes its geometry from the viewport rather than from the last
 * measurement — see `CutOpts.viewport` for the phone-shaped reason why.
 */
export function useViewportCut<T extends HTMLElement>(tag: string) {
  const wall = useWall();
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return wall.addCut(el, { cycle: 0, ampY: 0, ampX: 0, fixed: true, viewport: true, tag });
  }, [wall, tag]);
  return ref;
}

/**
 * A scroll set piece.
 *
 * `apply` is called with 0–1 as the anchor crosses the middle of the screen,
 * and only when that number has actually moved. Write one property and write
 * it to the element you were handed; do not read the DOM in here and do not
 * touch anything that would change how a cut samples the photograph.
 *
 * The function is held in a ref, so a closure written inline at the call site
 * is fine and the stage is registered exactly once.
 *
 * `span` is not held in a ref, because changing it has to re-register. If you
 * give it the function form, hoist the function out of the component — an
 * inline arrow is a new identity every render and would re-register the stage
 * on every one of them.
 */
export function useStage<A extends HTMLElement, T extends HTMLElement = A>(
  opts: Omit<StageOpts, "anchor" | "target" | "apply"> & {
    apply: (el: T, open: number, signed: number, box: StageBox) => void;
    /** Somewhere else to write to. Defaults to the anchor itself. */
    target?: RefObject<T | null>;
  },
) {
  const wall = useWall();
  const anchorRef = useRef<A | null>(null);
  const ownTarget = useRef<T | null>(null);
  const applyRef = useRef(opts.apply);
  applyRef.current = opts.apply;

  const { span, eps, atRest, target } = opts;
  const targetRef = target ?? ownTarget;

  useEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    return wall.addStage({
      anchor,
      target: targetRef.current ?? anchor,
      span,
      eps,
      atRest,
      apply: (el, open, signed, box) => applyRef.current(el as T, open, signed, box),
    });
  }, [wall, span, eps, atRest, targetRef]);

  return { anchorRef, targetRef };
}

/**
 * Display type measured to the room it has, never guessed.
 *
 * `fit` is read as primitives for the dependency list, so an options object
 * written inline at the call site does not re-register the element on every
 * render, and registering twice under StrictMode is still a no-op.
 */
export function useFit<T extends HTMLElement>(fit: FitOpts) {
  const wall = useWall();
  const ref = useRef<T | null>(null);
  const { wFrac, hFrac, hPx, maxPx, minPx } = fit;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return wall.addFit(el, { wFrac, hFrac, hPx, maxPx, minPx });
  }, [wall, wFrac, hFrac, hPx, maxPx, minPx]);
  return ref;
}

/** Both at once — the usual case for a heading cut out of the wall. */
export function useCutFit<T extends HTMLElement>(
  cut: { cycle: number; ampY?: number; ampX?: number; tag?: string },
  fit: FitOpts,
) {
  const wall = useWall();
  const ref = useRef<T | null>(null);
  const { cycle, ampY, ampX, tag } = cut;
  const { wFrac, hFrac, hPx, maxPx, minPx } = fit;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const a = wall.addCut(el, { cycle, ampY, ampX, tag });
    const b = wall.addFit(el, { wFrac, hFrac, hPx, maxPx, minPx });
    return () => {
      a();
      b();
    };
  }, [wall, cycle, ampY, ampX, tag, wFrac, hFrac, hPx, maxPx, minPx]);
  return ref;
}
