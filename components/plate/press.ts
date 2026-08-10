"use client";

/**
 * The press.
 *
 * Every section of this route is a plate on one sheet, and this is the thing
 * that runs them. A plate registers itself here on mount; the route's single
 * frame callback walks the set once per frame, reads every plate's real
 * bounding box, works out how close each one is to being in register, and
 * writes three custom properties onto it. Everything downstream — the inks,
 * the registration targets, the plate edge, the type — is plain CSS reading
 * those properties.
 *
 * Nothing here calls setState. Nothing re-renders.
 */

import { createContext, useContext } from "react";
import { DURATION } from "@/lib/song";

export interface PlateHandle {
  el: HTMLElement;
  /**
   * How much this plate obeys the global crossing of the two line screens.
   * The hero is 1 — it is the plate the press is set up on. The rest are low,
   * so the whole sheet still breathes together without any of them stealing
   * the arrival.
   */
  bias: number;
  /** Multiplier on the ink separation. Photographs take more than type. */
  amp: number;
  /** Pulses of phase offset, so the sheet flexes instead of moving as a slab. */
  phase: number;
  /** The hero plate is never "arriving"; it is already on the press. */
  hero: boolean;
  /** Scratch, rewritten every frame during the read pass. */
  top: number;
  bottom: number;
  width: number;
  height: number;
  /**
   * Whether this plate was written to on the last frame.
   *
   * A plate a long way off the window is not written to at all. One custom
   * property written onto a plate invalidates style for that plate's whole
   * subtree, and the cost is per plate rather than per property — measured at
   * 375x812, writing all five plates every frame costs 1.41 ms of style and
   * layout against 0.61 ms for the two that are anywhere near the window, and
   * the number of properties written barely moves it. The gate is generous
   * enough that a plate is always live well before it is visible.
   */
  near: boolean;
  /**
   * The side of the square the plate's own two line screens are drawn on, in
   * px, and the last value written for it.
   *
   * A box rotating through the whole circle has to be at least as big as its
   * parent's diagonal in BOTH directions or it uncovers a strip at the angles
   * near a quarter turn. The old 200%-by-200% box is wide enough on a desktop
   * plate and too narrow on a phone one, where a plate is three or four times
   * taller than it is wide. A square of the plate's own diagonal is both
   * correct at every angle and smaller than what it replaces.
   */
  side: number;
  /** Last quantised filter terms written for this plate's photographs. */
  fb: number;
  fc: number;
  fs: number;
}

export interface Press {
  add(handle: PlateHandle): () => void;
}

export const PressContext = createContext<Press | null>(null);

export function usePress(): Press | null {
  return useContext(PressContext);
}

/** Pulses over which the ink separation opens and shuts. */
export const SPREAD = 12;
/**
 * Degrees per pulse for each of the two line screens.
 *
 * The angles are accumulated frame by frame rather than derived from the
 * absolute pulse, because the rate itself changes when the record arrives —
 * multiplying a pulse count that is already in the hundreds would spin the
 * screens through half a revolution at the moment of the change.
 */
export const TURN_A = 1.6;
export const TURN_B = -1.0;
export const BASE_A = 9;
export const BASE_B = -9;
/**
 * How much faster the two screens turn against each other once the press is
 * running. With the record's own pulse also being shorter than the idle one,
 * the crossing period goes from about thirteen seconds at rest to about six
 * while the record is locked: playing means the sheet keeps snapping into
 * focus.
 */
export const TURN_GAIN = 0.85;
/** How near the two screen angles must be before the interference vanishes. */
export const CROSS_WINDOW = 12;
/** How much wider that window opens while the press is running, so the
 *  in-register moment also dwells longer rather than merely arriving more often. */
export const CROSS_GAIN = 0.35;

/** Degrees a plate is canted out of true at the worst of its arrival. */
export const SLEW_DEG = 1.6;
/**
 * Pixels the gripper rails repeat over. The perforation is on a 26px pitch and
 * the register tick every fifth one, so both tile evenly inside this and the
 * wrap is invisible.
 */
export const FEED_PERIOD = 130;
/** Pixels per second the sheet creeps through the press with nobody scrolling. */
export const IDLE_CREEP = 11;
/** ...and how much more it feeds once the record is locked. */
export const RUN_CREEP = 170;

export const TAU = Math.PI * 2;

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smooth(v: number): number {
  return v * v * (3 - 2 * v);
}

/**
 * Round to a step.
 *
 * Used on the terms of the photographs' ink filter. Every other property the
 * frame loop writes is a transform or an opacity, which the compositor takes
 * for nothing; `filter` is the one that makes the browser re-render the
 * filtered layer, and there are two of those behind every photograph on the
 * sheet. Rounded to a step no eye can find, a slow decay re-renders a handful
 * of times instead of sixty.
 */
export function step(v: number, n: number): number {
  return Math.round(v * n) / n;
}

/**
 * What the seek control tells a screen reader.
 *
 * The sheet shows position graphically and never as a clock, but a slider that
 * announces nothing is a slider nobody can use. This is a share of the run, not
 * a reading off the record's measured grid.
 */
export function runText(seconds: number): string {
  const pct = Math.round(clamp01(DURATION > 0 ? seconds / DURATION : 0) * 100);
  if (pct <= 0) return "At the head of the run";
  if (pct >= 100) return "At the end of the run";
  return `${pct} per cent through the run`;
}
