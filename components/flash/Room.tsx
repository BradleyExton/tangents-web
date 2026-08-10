"use client";

/**
 * The rig.
 *
 * FLASH is one device repeated: a bulb fires, something is briefly visible, and
 * what is left behind is an afterimage cooling toward cyanotype. The hero does
 * it on a canvas with three photographs. Everything below the hero does it with
 * this — the same counting, the same decay, applied to real content.
 *
 * A lamp is any element that has been handed a count. Every time the clock's
 * step advances, a lamp whose count comes round is struck: its exposure goes to
 * one and its flash transient goes to one, and both then decay. Exposure decays
 * to zero, which in the stylesheet is not darkness but the readable ghost.
 *
 * A lamp is only counted while it is in the frame, and crossing into the frame
 * is itself what strikes it — so scrolling is what moves you through the room.
 *
 * The counts given out disagree with each other the way the hero's three bulbs
 * do. When two lamps in one section do come round together, that section
 * whiteouts, and the page takes a little of it too.
 *
 * ── three things the rig does that the counting does not ──────────────────
 *
 * 1. THE LIGHT PLANE. There is a plane hanging in the viewport, a little above
 *    the middle, and it is fixed to the visitor rather than to the document.
 *    Scrolling drives it through the room. Every lamp knows how near it is
 *    (`--fl-p`) and which side of it it is on (`--fl-d`, signed), and the
 *    instant a lamp's middle crosses it, the lamp fires — harder the faster you
 *    were moving. Nothing about it runs when the page is still, so it adds no
 *    motion to the resting state; it is entirely a thing you do.
 *
 * 2. THE SHUTTER. A section does not fade in. It arrives behind a focal-plane
 *    blade that travels across it, and the lamps inside are struck in the order
 *    the slit reaches them. The blade starts closed — set before first paint,
 *    the way `data-dark` is — so it can only ever reveal, never hide, and once
 *    it has finished travelling it is gone for good. With no JavaScript, and
 *    under reduced motion, it is simply never closed in the first place.
 *
 * 3. LIVELINESS. `live` is zero at rest and rises with the record's own heat
 *    while it is locked. It is not an on-switch for anything — every lamp is
 *    already firing before it exists. It makes the same room busier: bulbs come
 *    round oftener, strike harder, cool faster, and the whole room takes a hit
 *    on the record's hardest attacks. The page-wide wash keeps the ceiling it
 *    already had; a full-frame white strobe is a hazard, not a mood.
 */

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import type { Clock, ClockState } from "@/lib/useClock";
import styles from "@/app/flash/flash.module.css";

/** Exposure decay, per second. Slow enough to read, fast enough to be a flash. */
const E_DECAY = 1.55;
/** The transient. Roughly a seventh of a second. */
const F_DECAY = 7.2;
/** A section's whiteout. */
const W_DECAY = 5.4;
/**
 * The page-wide one, and deliberately much faster. It screens magnesium over
 * the ink as well as the room, so while it is up it is flattening every
 * contrast on the page — including the hero's inverted wordmark, which is lit
 * by a bloom on the canvas that clears in about a quarter of a second. The wash
 * has to be gone before that is, or there is a moment of dark ink on a lifted
 * room. A shorter full-frame flash is the safer one anyway.
 */
const PAGE_W_DECAY = 12;

/**
 * Page wash ceiling for a *coincidence*.
 *
 * The page-wide wash is a screen of magnesium over everything, type included,
 * so it lifts the ground faster than it lifts the ink. Measured against the
 * cooled ghost on the flat night ground, 0.20 opacity is where that lands on
 * 4.5:1 — and a coincidence only strikes the two lamps that caused it, so
 * everything else on the page is cooled at that moment. WASH_SCALE * this is
 * the opacity actually written, and it is kept under that number.
 *
 * The record arriving is the exception and is allowed the full wash, because
 * `strikeAll` lights every lamp on the page in the same instant — nothing is
 * sitting cooled underneath it. Exposure decays slower than the wash does, so
 * the type is still bright long after the room has come back down.
 *
 * Everything the record does while it is playing lives under this same
 * ceiling. The playing state is busier, not brighter.
 */
const WASH_MAX = 0.28;
const WASH_SCALE = 0.34;

/** Where the light plane hangs, as a share of the viewport from the top. */
const PLANE = 0.44;
/** How far past a lamp's own edges the plane is still felt, as a share of vh. */
const PLANE_REACH = 0.17;

/**
 * The room-wide hit the record's hardest attacks land, and the least time
 * between two of them. Fifty-four onsets in the recording are over 0.9, and
 * some of them are a sixth of a second apart — unrefused that is a strobe.
 * Held to one every nine tenths of a second it is a room that flinches.
 */
const SURGE_STRENGTH = 0.9;
const SURGE_GAP_MS = 900;
/** What a surge adds to the page wash. Well inside WASH_MAX, and it is capped there anyway. */
const SURGE_WASH = 0.16;

/**
 * The least time between two page-wide washes thrown by a *section arriving*.
 *
 * On a desktop a contact sheet arrives three across and washes the page once.
 * On a phone it arrives two across, three times, and the dates arrive one row
 * at a time — the same rule that reads as one flashbulb on a laptop reads as a
 * strobe on a handset held at arm's length. The ceiling is untouched; this
 * limits how often the room may go near it. Matched to the record's own surge
 * gap, because they are the same hazard.
 */
const ARRIVAL_GAP_MS = 900;

interface Lamp {
  el: HTMLElement;
  group: HTMLElement | null;
  count: number;
  phase: number;
  e: number;
  f: number;
  /** Last values actually written to the element. */
  we: number;
  wf: number;
  live: boolean;
  /** Document-space geometry, for the light plane. Refreshed, never per frame. */
  top: number;
  h: number;
  /** Which side of the plane the lamp's middle was on last frame. 0 = unknown. */
  side: number;
  /** Nearness to the plane, and the signed version of it. */
  p: number;
  wp: number;
  d: number;
  wd: number;
  /** True once the section's shutter slit has passed over this lamp. */
  slit: boolean;
}

interface GroupState {
  el: HTMLElement;
  w: number;
  ww: number;
  /**
   * The section's whiteout, as an element of its own rather than a custom
   * property on the section. Measured: writing `--fl-w` on the three section
   * wrappers cost 0.44 ms of style resolution per frame on a laptop, because a
   * custom property set on a section re-resolves every node inside it. One
   * opacity on one leaf is a composited change and costs nothing.
   */
  flare: HTMLElement | null;
  /** The travelling blade and its leading edge. */
  blade: HTMLElement | null;
  slit: HTMLElement | null;
  /** 0 closed, 1 open. */
  s: number;
  running: boolean;
  opened: boolean;
  speed: number;
  top: number;
  h: number;
}

interface Rig {
  attach(el: HTMLElement, count: number, phase: number): () => void;
  wash(): number;
  /** Cached scroll position and viewport height, so nothing else has to ask the
   *  layout engine for them in the middle of a frame. */
  scrollY(): number;
  viewportH(): number;
}

const RigCtx = createContext<Rig | null>(null);

interface RigApi extends Rig {
  frame(s: ClockState): void;
  setWash(el: HTMLElement | null): void;
  setGrain(el: HTMLElement | null): void;
  prepareGroups(root: HTMLElement): void;
  /** Hand the rig the scroll position and the viewport, in layout space.
   *  Called from a passive listener, never from inside a frame. */
  note(scrollY: number, viewportH: number, viewportW: number): void;
  strikeAll(gain: number, wash: number): void;
  strikeAt(target: HTMLElement): void;
  /** The opacity the page-wide wash is currently painted at, 0-1. Anything
   *  measuring its own contrast has to know: the wash screens magnesium over
   *  the type as well as over the room. */
  wash(): number;
  dispose(): void;
  reduced(): boolean;
}

function createRig(reduced: () => boolean): RigApi {
  const lamps = new Map<Element, Lamp>();
  const groups = new Map<HTMLElement, GroupState>();
  const hits = new Map<HTMLElement, number>();
  let io: IntersectionObserver | null = null;
  let gio: IntersectionObserver | null = null;
  let washEl: HTMLElement | null = null;
  let grainEl: HTMLElement | null = null;
  let wash = 0;
  let washWritten = -1;
  let grainWritten = -1;
  let lastSweep = 0;

  /** Read once from a listener, never from inside a frame. */
  let sy = 0;
  let vh = 1;
  let vw = 1;
  let lastSy = 0;
  /** When a section arriving last threw a page-wide wash. */
  let lastArrival = -9999;
  /** Smoothed |scroll speed|, 0-1. */
  let rush = 0;

  /** 0 at rest, rising with the record. See the header. */
  let live = 0;
  let lastSurge = 0;

  const write = (lamp: Lamp) => {
    if (Math.abs(lamp.e - lamp.we) > 0.004 || (lamp.e === 0) !== (lamp.we === 0)) {
      lamp.el.style.setProperty("--fl-e", lamp.e.toFixed(3));
      lamp.we = lamp.e;
    }
    if (Math.abs(lamp.f - lamp.wf) > 0.004 || (lamp.f === 0) !== (lamp.wf === 0)) {
      lamp.el.style.setProperty("--fl-f", lamp.f.toFixed(3));
      lamp.wf = lamp.f;
    }
  };

  const strike = (lamp: Lamp, gain: number) => {
    lamp.e = 1;
    lamp.f = Math.min(1, Math.max(lamp.f, gain));
    // Once a bulb has found it, it never goes back to nothing.
    if (lamp.el.dataset.lit !== "1") lamp.el.dataset.lit = "1";
    write(lamp);
    if (lamp.group) hits.set(lamp.group, (hits.get(lamp.group) ?? 0) + 1);
  };

  /** A strike that must never feed the coincidence whiteout. Scrolling fast
   *  down a three-across contact sheet would otherwise wash the page over and
   *  over; the plane is a light you carry, not an accident of counting. */
  const strikeQuiet = (lamp: Lamp, gain: number) => {
    hits.clear();
    strike(lamp, gain);
    hits.clear();
  };

  const registerGroup = (g: HTMLElement) => {
    let st = groups.get(g);
    if (!st) {
      st = {
        el: g,
        w: 0,
        ww: -1,
        flare: g.querySelector<HTMLElement>("[data-fl-flare]"),
        blade: null,
        slit: null,
        s: 1,
        running: false,
        opened: true,
        speed: 1.6,
        top: 0,
        h: 0,
      };
      groups.set(g, st);
    }
    return st;
  };

  const groupOf = (el: HTMLElement) => {
    const g = el.closest<HTMLElement>("[data-fl-group]");
    if (!g) return null;
    registerGroup(g);
    return g;
  };

  /** Finish a section's exposure now, wherever the blade had got to. */
  const openGroup = (g: GroupState) => {
    g.s = 1;
    g.running = false;
    g.opened = true;
    if (g.blade) g.blade.style.transform = "translate3d(0,100%,0)";
    if (g.slit) g.slit.style.opacity = "0";
  };

  const startGroup = (g: GroupState, rect: DOMRect) => {
    if (g.opened || g.running) return;
    g.top = rect.top + sy;
    g.h = rect.height;
    // A tall section takes longer to expose than a short one, within reason.
    const ratio = vh > 0 ? rect.height / vh : 1;
    g.speed = 1 / Math.min(1.4, Math.max(0.42, 0.4 + 0.3 * ratio));
    // Already gone past — a deep link, or a restored scroll position. There is
    // nothing to reveal, so do not make a performance out of it.
    if (rect.top < -vh * 0.15) {
      openGroup(g);
      return;
    }
    g.running = true;
  };

  const ensureIO = () => {
    if (io) return io;
    io = new IntersectionObserver(
      (entries) => {
        hits.clear();
        for (const en of entries) {
          const lamp = lamps.get(en.target);
          if (!lamp) continue;
          const r = en.boundingClientRect;
          lamp.top = r.top + sy;
          lamp.h = r.height;
          if (en.isIntersecting) {
            // Arriving in the frame is itself what trips the bulb.
            if (!lamp.live) {
              lamp.live = true;
              lamp.side = 0;
              strike(lamp, 1);
            }
          } else {
            lamp.live = false;
          }
        }
        // A whole section arriving at once goes off in your face. The section's
        // own whiteout is local and cheap and may happen every time; the
        // page-wide one is the hazard, and on a narrow screen a sheet arrives
        // two at a time over and over, so it is rate-limited.
        const t = performance.now();
        for (const [gel, n] of hits) {
          if (n < 2) continue;
          const g = groups.get(gel);
          if (g) g.w = Math.min(1, g.w + 0.55);
          if (t - lastArrival > ARRIVAL_GAP_MS) {
            lastArrival = t;
            wash = Math.min(WASH_MAX, wash + 0.3);
          }
        }
        hits.clear();
      },
      { threshold: 0, rootMargin: "0px 0px -8% 0px" },
    );
    return io;
  };

  const ensureGIO = () => {
    if (gio) return gio;
    gio = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          const g = groups.get(en.target as HTMLElement);
          if (g) startGroup(g, en.boundingClientRect);
        }
      },
      { threshold: 0 },
    );
    return gio;
  };

  /**
   * Layout truth, not `window.innerHeight`.
   *
   * Every lamp's geometry here is document space — `getBoundingClientRect` plus
   * `scrollY` — and that is the layout viewport. On a phone `innerHeight` is
   * the *visual* viewport: it shrinks and grows by the height of the URL bar as
   * you scroll, and it disagrees with `clientHeight` by up to about eighty
   * pixels. Mixing the two puts the light plane in the wrong place and moves it
   * about while the chrome slides. `documentElement.clientHeight` is the same
   * space the rects are in.
   */
  const readViewport = () => {
    sy = window.scrollY;
    vh = document.documentElement.clientHeight || 1;
    vw = document.documentElement.clientWidth || 1;
  };

  return {
    reduced,

    scrollY: () => sy,
    viewportH: () => vh,

    note(scrollY, viewportH, viewportW) {
      sy = scrollY;
      vh = viewportH || 1;
      vw = viewportW || 1;
    },

    attach(el, count, phase) {
      el.dataset.flLamp = "";
      if (reduced()) {
        // Simply lit, and it stays lit.
        el.style.setProperty("--fl-e", "1");
        el.style.setProperty("--fl-f", "0");
        el.dataset.lit = "1";
        return () => {
          delete el.dataset.flLamp;
        };
      }
      const lamp: Lamp = {
        el,
        group: groupOf(el),
        count: Math.max(2, Math.round(count)),
        phase: Math.round(phase),
        e: 0,
        f: 0,
        we: -1,
        wf: -1,
        live: false,
        top: 0,
        h: 0,
        side: 0,
        p: 0,
        wp: -1,
        d: 0,
        wd: -9,
        slit: false,
      };
      lamps.set(el, lamp);
      el.style.setProperty("--fl-e", "0");
      el.style.setProperty("--fl-f", "0");
      readViewport();
      const r = el.getBoundingClientRect();
      lamp.top = r.top + sy;
      lamp.h = r.height;
      ensureIO().observe(el);
      // Mounted already in the frame — light it now rather than a beat later.
      if (r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw) {
        lamp.live = true;
        strikeQuiet(lamp, 1);
      }
      return () => {
        io?.unobserve(el);
        lamps.delete(el);
        delete el.dataset.flLamp;
      };
    },

    setWash(el) {
      washEl = el;
    },

    setGrain(el) {
      grainEl = el;
    },

    /**
     * Close every section's blade before the first paint, and watch for them
     * arriving. Under reduced motion nothing is closed, so nothing has to open.
     */
    prepareGroups(root) {
      readViewport();
      const els = root.querySelectorAll<HTMLElement>("[data-fl-group]");
      // The flare is registered whatever the motion setting, so the section is
      // never left holding a stale opacity.
      for (const el of els) registerGroup(el);
      if (reduced()) return;
      for (const el of els) {
        const g = registerGroup(el);
        g.blade = el.querySelector<HTMLElement>("[data-fl-blade]");
        g.slit = el.querySelector<HTMLElement>("[data-fl-slit]");
        if (!g.blade) continue;
        g.s = 0;
        g.opened = false;
        g.running = false;
        g.blade.style.transform = "translate3d(0,0,0)";
        if (g.slit) g.slit.style.opacity = "1";
        ensureGIO().observe(el);
      }
    },

    wash() {
      return wash * WASH_SCALE;
    },

    /**
     * A keyboard is a bulb. Tab into anything that has not been exposed yet and
     * it fires — otherwise the focus ring is sitting on an invisible section and
     * the visitor has no idea where they are. The same goes for a blade still
     * travelling: focus does not wait behind it.
     */
    strikeAt(target) {
      const gel = target.closest<HTMLElement>("[data-fl-group]");
      if (gel) {
        const g = groups.get(gel);
        if (g && !g.opened) openGroup(g);
      }
      const host = target.closest<HTMLElement>("[data-fl-lamp]");
      if (!host) return;
      const lamp = lamps.get(host);
      if (!lamp) return;
      lamp.live = true;
      strikeQuiet(lamp, 1);
    },

    strikeAll(gain, w) {
      if (reduced()) return;
      hits.clear();
      for (const lamp of lamps.values()) strike(lamp, gain);
      hits.clear();
      wash = Math.min(1, wash + w);
      for (const g of groups.values()) g.w = Math.min(1, g.w + w);
    },

    frame(s) {
      if (reduced()) return;

      /* ── how alive the room is ─────────────────────────────────── */

      // Zero at rest, and it reaches it smoothly rather than dropping out.
      const target = s.playing ? 0.34 + 0.66 * s.heat : 0;
      live += (target - live) * Math.min(1, s.dt * 9);
      if (live < 0.002) live = 0;

      // Insurance. A lamp that has never been lit but is plainly on screen gets
      // lit anyway: a section a visitor can see and cannot read is a broken
      // page, however good the reason. The same sweep re-reads geometry, which
      // is the only layout read in the whole rig and it is batched here, before
      // anything in this frame has been written.
      if (s.now - lastSweep > 700) {
        lastSweep = s.now;
        const unlit: Lamp[] = [];
        for (const lamp of lamps.values()) {
          if (!lamp.live && lamp.el.dataset.lit === "1") continue;
          const r = lamp.el.getBoundingClientRect();
          lamp.top = r.top + sy;
          lamp.h = r.height;
          const on = r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
          if (on && lamp.el.dataset.lit !== "1") unlit.push(lamp);
        }
        for (const g of groups.values()) {
          if (g.opened) continue;
          const r = g.el.getBoundingClientRect();
          g.top = r.top + sy;
          g.h = r.height;
          if (!g.running && r.top < vh && r.bottom > 0) startGroup(g, r);
        }
        for (const lamp of unlit) {
          lamp.live = true;
          strikeQuiet(lamp, 1);
        }
      }

      /* ── the counting ──────────────────────────────────────────── */

      if (s.stepped) {
        hits.clear();
        const gain = Math.min(1, 0.66 + s.strength * 0.9 + live * 0.3);
        // While the record is playing a bulb also comes round on the half of
        // its own count, but only where the record actually hits. The counts
        // still disagree; there are simply more of them.
        const halves = live > 0.22 && s.strength > 0.72 - live * 0.2;
        for (const lamp of lamps.values()) {
          if (!lamp.live) continue;
          const m = (((s.step - lamp.phase) % lamp.count) + lamp.count) % lamp.count;
          if (m === 0) {
            strike(lamp, gain);
          } else if (halves && m === lamp.count >> 1) {
            strike(lamp, Math.min(1, 0.5 + live * 0.35));
          }
        }
        for (const [gel, n] of hits) {
          if (n < 2) continue;
          const g = groups.get(gel);
          if (g) g.w = Math.min(1, g.w + (0.5 + live * 0.3) * (n - 1));
          wash = Math.min(WASH_MAX, wash + 0.22 * (n - 1));
        }
        hits.clear();

        // The record's hardest attacks take the whole room, not one section.
        if (
          s.playing &&
          s.strength > SURGE_STRENGTH &&
          s.now - lastSurge > SURGE_GAP_MS
        ) {
          lastSurge = s.now;
          hits.clear();
          for (const lamp of lamps.values()) if (lamp.live) strike(lamp, 1);
          hits.clear();
          wash = Math.min(WASH_MAX, wash + SURGE_WASH);
        }
      }

      /* ── the light plane, and the blades ───────────────────────── */

      const vel = Math.abs(sy - lastSy) / Math.max(0.001, s.dt);
      lastSy = sy;
      rush += (Math.min(1, vel / 2600) - rush) * Math.min(1, s.dt * 8);

      const plane = sy + vh * PLANE;

      for (const lamp of lamps.values()) {
        if (!lamp.live) {
          if (lamp.wp !== 0) {
            lamp.el.style.setProperty("--fl-p", "0");
            lamp.wp = 0;
          }
          lamp.side = 0;
          continue;
        }
        const mid = lamp.top + lamp.h / 2;
        const reach = lamp.h / 2 + vh * PLANE_REACH;
        const d = (plane - mid) / reach;
        const cd = d < -1 ? -1 : d > 1 ? 1 : d;
        const p = d * d >= 1 ? 0 : 1 - d * d;

        if (Math.abs(p - lamp.wp) > 0.012 || (p === 0) !== (lamp.wp === 0)) {
          lamp.el.style.setProperty("--fl-p", p.toFixed(3));
          lamp.wp = p;
        }
        if (Math.abs(cd - lamp.wd) > 0.012) {
          lamp.el.style.setProperty("--fl-d", cd.toFixed(3));
          lamp.wd = cd;
        }

        // The crossing. This is the bulb that fires because you moved.
        const side = mid >= plane ? 1 : -1;
        if (lamp.side !== 0 && side !== lamp.side) {
          strikeQuiet(lamp, 0.72 + rush * 0.28);
        }
        lamp.side = side;

        // And the slit, while a section is still being exposed.
        const gel = lamp.group;
        if (gel && !lamp.slit) {
          const g = groups.get(gel);
          if (g && g.running && mid <= g.top + g.s * g.h) {
            lamp.slit = true;
            strikeQuiet(lamp, 1);
          } else if (g && g.opened) {
            lamp.slit = true;
          }
        }
      }

      /* ── decay, and what is written out ────────────────────────── */

      const ke = Math.exp(-s.dt * E_DECAY * (1 + live * 0.55));
      const kf = Math.exp(-s.dt * F_DECAY);
      const kw = Math.exp(-s.dt * W_DECAY);

      // Only a lamp that is actually on screen is written out. Setting a custom
      // property on a lamp re-resolves style for everything inside it, and
      // measured on a laptop that is 0.06 ms a lamp: fourteen of them every
      // frame was 0.79 ms of style resolution for nine lamps nobody can see.
      // Nothing is lost — an off-screen lamp keeps decaying in the numbers, and
      // coming back into the frame is itself what strikes it, which writes.
      for (const lamp of lamps.values()) {
        lamp.e *= ke;
        lamp.f *= kf;
        if (lamp.e < 0.0015) lamp.e = 0;
        if (lamp.f < 0.0015) lamp.f = 0;
        if (lamp.live) write(lamp);
      }

      for (const g of groups.values()) {
        if (g.running) {
          g.s += s.dt * g.speed;
          if (g.s >= 1) {
            openGroup(g);
          } else {
            if (g.blade) g.blade.style.transform = `translate3d(0,${(g.s * 100).toFixed(2)}%,0)`;
            if (g.slit) g.slit.style.opacity = (1 - g.s * 0.65).toFixed(3);
          }
        }
        g.w *= kw;
        if (g.w < 0.002) g.w = 0;
        if (g.flare && (Math.abs(g.w - g.ww) > 0.004 || (g.w === 0) !== (g.ww === 0))) {
          // Measured: 0.09 screens the type as well as the ground, so a fully
          // cooled ghost inside a whiting-out section still reads 4.7:1 even
          // with the page wash at its own ceiling underneath it.
          g.flare.style.opacity = (g.w * 0.09).toFixed(4);
          g.ww = g.w;
        }
      }

      wash *= Math.exp(-s.dt * PAGE_W_DECAY);
      if (wash < 0.002) wash = 0;
      if (washEl && Math.abs(wash - washWritten) > 0.004) {
        washEl.style.opacity = (wash * WASH_SCALE).toFixed(3);
        washWritten = wash;
      }

      // The room's own hum. Written straight onto the grain rather than into a
      // custom property on the root, which would put the whole document through
      // style resolution once a frame for one number.
      if (grainEl) {
        const gopa = 0.28 + live * 0.07;
        if (Math.abs(gopa - grainWritten) > 0.004) {
          grainEl.style.opacity = gopa.toFixed(3);
          grainWritten = gopa;
        }
      }
    },

    dispose() {
      io?.disconnect();
      io = null;
      gio?.disconnect();
      gio = null;
      lamps.clear();
      groups.clear();
      washEl = null;
      grainEl = null;
    },
  };
}

export function Room({ clock, children }: { clock: Clock; children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const washRef = useRef<HTMLDivElement>(null);
  const grainRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<RigApi | null>(null);
  // clock.reduced() is seeded during the first client render, so it is already
  // right here — the rig no longer needs a matchMedia call of its own.
  if (rigRef.current === null) rigRef.current = createRig(clock.reduced);
  const rig = rigRef.current;

  // Before paint, and before any child attaches itself, so there is never a
  // frame in which the whole page is visible and then goes out.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (!rig.reduced()) root.dataset.dark = "1";
    rig.setWash(washRef.current);
    rig.setGrain(grainRef.current);
    rig.prepareGroups(root);
    return () => {
      delete root.dataset.dark;
    };
  }, [rig]);

  // Scroll and viewport are read here and nowhere else. The listener does
  // nothing but copy two numbers, so it can never make a frame drop, and the
  // rig never has to ask the layout engine for them mid-frame.
  useEffect(() => {
    const onScroll = () => {
      const d = document.documentElement;
      rig.note(window.scrollY, d.clientHeight, d.clientWidth);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    // A phone's URL bar sliding away changes the visual viewport without a
    // scroll or a resize on some browsers. The plane is measured in layout
    // space and does not move, but the listener is what keeps `sy` honest
    // while the page settles afterwards, so it is worth the two lines.
    window.visualViewport?.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.visualViewport?.removeEventListener("resize", onScroll);
    };
  }, [rig]);

  useEffect(() => {
    const root = rootRef.current;
    const unsubFrame = clock.subscribe((s) => rig.frame(s));
    const unsubTransport = clock.onTransport((playing) => {
      if (root) {
        if (playing) root.dataset.playing = "1";
        else delete root.dataset.playing;
      }
      // The record arriving is the biggest bulb on the page: every lamp at once.
      if (playing) rig.strikeAll(1, 1);
    });
    return () => {
      unsubFrame();
      unsubTransport();
    };
  }, [clock, rig]);

  // Tabbing into a section that has not been exposed yet lights it.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onFocus = (e: FocusEvent) => {
      const t = e.target;
      if (t instanceof HTMLElement) rig.strikeAt(t);
    };
    root.addEventListener("focusin", onFocus);
    return () => root.removeEventListener("focusin", onFocus);
  }, [rig]);

  useEffect(() => () => rig.dispose(), [rig]);

  return (
    <RigCtx.Provider value={rig}>
      <div className={styles.room} ref={rootRef}>
        <a className={styles.skip} href="#record">
          Skip to the record
        </a>
        {children}
        <div className={styles.grain} ref={grainRef} aria-hidden="true" />
        <div className={styles.wash} ref={washRef} aria-hidden="true" />
      </div>
    </RigCtx.Provider>
  );
}

/** The rig itself, for anything that needs to know what the room is doing. */
export function useRig(): Rig | null {
  return useContext(RigCtx);
}

/**
 * Hand an element a count. It will be dark until it enters the frame, blaze
 * whenever its count comes round, and cool to the ghost in between.
 */
export function useBulb<T extends HTMLElement>(count: number, phase = 0) {
  const ref = useRef<T | null>(null);
  const rig = useContext(RigCtx);
  useEffect(() => {
    const el = ref.current;
    if (!el || !rig) return;
    return rig.attach(el, count, phase);
  }, [rig, count, phase]);
  return ref;
}

/**
 * The focal-plane blade a section arrives behind, and the section's own
 * whiteout. Rendered open and dark — a page with no JavaScript, and a visitor
 * who has asked for less motion, never sees either — and the blade is closed by
 * the rig before the first paint if it is going to travel.
 *
 * The flare is a leaf element with an opacity the rig writes straight onto it,
 * rather than a custom property on the section. Same picture, and it is not a
 * style resolution for every node in the section once a frame.
 */
export function Shutter() {
  return (
    <>
      <div className={styles.flare} data-fl-flare="" aria-hidden="true" />
      <div className={styles.shutter} aria-hidden="true">
        <div className={styles.shutterBlade} data-fl-blade="">
          <span className={styles.shutterSlit} data-fl-slit="" />
        </div>
      </div>
    </>
  );
}
