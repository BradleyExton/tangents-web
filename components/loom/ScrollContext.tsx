"use client";

/**
 * Where the visitor is, without a single re-render.
 *
 * A passive scroll listener stores one number. Everything geometric — where
 * the pinned hero starts, how much travel it has — is measured on resize and
 * cached, so `pin()` is arithmetic on three cached numbers and can be called
 * from inside the frame callback without touching layout.
 *
 * `pin()` is 0 the moment the hero is reached and 1 when the visitor has
 * scrolled all the way through its extra travel. If there is no extra travel —
 * which is what `prefers-reduced-motion` sets up, in CSS, by taking
 * `--pin` to zero — it is 0 forever and the set piece resolves to its settled
 * state without any JavaScript knowing about it.
 */

import { createContext, useContext } from "react";

export interface LoomScroll {
  /** 0-1 through the hero's pinned travel. Cheap; safe in a frame callback. */
  pin(): number;
  /** Re-cache the geometry. From a ResizeObserver, never per frame. */
  measure(pinEl: HTMLElement | null, stickyEl: HTMLElement | null): void;
  /** Store the scroll offset. From a passive scroll listener. */
  setY(y: number): void;
  /** The last stored scroll offset. */
  y(): number;
}

export function makeScroll(): LoomScroll {
  let top = 0;
  let travel = 0;
  let offset = 0;

  return {
    pin() {
      if (travel < 1) return 0;
      const t = (offset - top) / travel;
      return t < 0 ? 0 : t > 1 ? 1 : t;
    },
    measure(pinEl, stickyEl) {
      if (!pinEl || !stickyEl) {
        top = 0;
        travel = 0;
        return;
      }
      top = pinEl.getBoundingClientRect().top + window.scrollY;
      travel = pinEl.offsetHeight - stickyEl.offsetHeight;
    },
    setY(v) {
      offset = v;
    },
    y() {
      return offset;
    },
  };
}

const Ctx = createContext<LoomScroll | null>(null);

export const ScrollProvider = Ctx.Provider;

export function useLoomScroll(): LoomScroll {
  const s = useContext(Ctx);
  if (!s) throw new Error("loom: no scroll store above this band");
  return s;
}
