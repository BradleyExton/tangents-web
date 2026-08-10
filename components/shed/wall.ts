"use client";

/**
 * SHED — the wall.
 *
 * There is one plaster wall, fixed to the viewport, and one photograph fixed
 * behind it. Nothing on this page is a picture placed on a background: every
 * photograph you can see is a hole cut in that wall, and every hole samples the
 * same photograph at the same registration.
 *
 * A "cut" is any element — a letterform, a rectangle — painted with the shared
 * photograph positioned so that, at rest, it shows exactly the pixels lying
 * behind it. Registration is therefore a property of where the element happens
 * to be on screen this frame, which is why scrolling slides the cuts across a
 * stationary picture instead of scrolling the picture away.
 *
 * Each cut then drifts off that true registration on a count of its own —
 * a whole number of pulses — and comes home to zero when its count comes round.
 * How far it goes is declared per cut; which way it goes is not, because a
 * cover-fitted photograph has room to spare in only one direction and which
 * one that is depends on the shape of the screen. See `swingOf`.
 * Every cycle divides 48, so on every forty-eighth pulse every cut on the page
 * is registered at once and the entire page is one continuous photograph seen
 * through many holes. That is the page's agreement moment.
 *
 * Two things ride on top of that, and neither is allowed to touch registration.
 *
 * `gain` scales every drift at once. At rest it is held back; with the record
 * on, it opens up. Because it only ever scales an amplitude that is already
 * inside the clamp, it can never carry a cut anywhere the clamp has not already
 * been proved safe.
 *
 * A *stage* is a scroll-driven effect. It knows where an anchor sits in the
 * document, works out how near that anchor's centre is to the centre of the
 * screen, and hands a 0–1 to a closure that writes one property. Stages only
 * ever change how much of a cut you can see — never where the photograph behind
 * it is sampled from — so the whole page stays one continuous picture however
 * far open or shut any one hole happens to be.
 */

import type { ClockState } from "@/lib/useClock";

/** Pulses between full-page agreements. Every cut's cycle divides this. */
export const AGREE = 48;
/** Pulses the room stays the same room at rest. A multiple of AGREE. */
export const SWAP_REST = 96;
/** And with the record on. The room turns over twice as often. */
export const SWAP_LIVE = 48;

/** Cycles available to a cut. Anything here divides AGREE. */
export const CYCLES = [2, 3, 4, 6, 8, 12, 16, 24, 48] as const;

export interface CutOpts {
  /** Pulses before this cut comes home to true registration. Must divide AGREE. */
  cycle: number;
  /**
   * How far it drifts, as a fraction of the photograph's height.
   *
   * This is an amount of travel rather than a direction. A cover fit has slack
   * in only one axis and which one depends on the shape of the screen, so on a
   * phone held upright the same number of pixels is spent sideways instead.
   * See `swingOf`.
   */
  ampY?: number;
  /** As a fraction of its width. */
  ampX?: number;
  /** Fixed-position elements do not move with the scroll. */
  fixed?: boolean;
  /**
   * This cut *is* the viewport — fixed, inset 0. Its geometry is then taken
   * from the viewport every frame instead of from the last measurement.
   *
   * That matters because a cut exactly the size of the screen is exactly the
   * size of the covered photograph, so a stale height by even one pixel makes
   * it larger than the image and the image stops covering it. A phone hiding
   * its URL bar changes the height without changing the width, and the page is
   * re-measured on a debounce — for those few frames a measured full-bleed cut
   * would show plaster down one edge. Reading the viewport instead cannot go
   * stale.
   */
  viewport?: boolean;
  /** Only ever used to name the offender in a `scan` report. */
  tag?: string;
}

export interface FitOpts {
  /** Fraction of the parent's width the type must fill. */
  wFrac: number;
  /** Fraction of the parent's height it may not exceed. 0 for no limit. */
  hFrac?: number;
  /**
   * A target line-box height in px, resolved against the viewport at layout.
   *
   * Fitting to a width is how you make one word fill a room. It is also why
   * five track titles read as five posters: a four-letter title fitted to the
   * same width as a ten-letter one is half again as tall. Fitting to a height
   * instead makes the five titles one running order with a ragged right edge,
   * which is what a tracklist is. Width then only ever shrinks the result, so
   * a long title still cannot overflow its column.
   */
  hPx?: (vw: number, vh: number) => number;
  maxPx?: number;
  minPx?: number;
}

interface Cut {
  el: HTMLElement;
  cycle: number;
  ampX: number;
  ampY: number;
  fixed: boolean;
  viewport: boolean;
  tag: string;
  x: number;
  y: number;
  /** Measured at layout. Needed to keep the drift inside the photograph. */
  w: number;
  h: number;
  size: string;
}

interface Fit {
  el: HTMLElement;
  wFrac: number;
  hFrac: number;
  hPx: ((vw: number, vh: number) => number) | null;
  maxPx: number;
  minPx: number;
}

export interface StageOpts {
  /** Whose place in the document drives the effect. */
  anchor: HTMLElement;
  /** What gets written to. Defaults to the anchor. */
  target?: HTMLElement;
  /**
   * How far the anchor's centre may be from the centre of the screen, in
   * viewport heights, before the effect is fully off. Smaller is snappier.
   *
   * A function is resolved at layout against the viewport, because a set piece
   * tuned on a wide screen goes past far too fast on a phone: the same
   * fraction of a viewport height is a much smaller number of pixels, and a
   * thumb covers it in one flick.
   */
  span?: number | ((vw: number, vh: number) => number);
  /** Nothing is written until `open` has moved this far. */
  eps?: number;
  /** The value held under prefers-reduced-motion. Nothing animates then. */
  atRest?: number;
  /**
   * `open` is 1 with the anchor dead centre and 0 once it is a whole band away.
   * `signed` is where it is: -1 above the centre of the screen, +1 below.
   * `box` is where the anchor is on screen right now, so an effect can be sized
   * to the room the anchor actually occupies rather than to a guessed height.
   */
  apply: (el: HTMLElement, open: number, signed: number, box: StageBox) => void;
}

/** Where the anchor is in the viewport this frame. All in px. */
export interface StageBox {
  top: number;
  height: number;
  vh: number;
}

interface Stage {
  anchor: HTMLElement;
  el: HTMLElement;
  span: number | ((vw: number, vh: number) => number);
  /** `span` resolved against the viewport at layout. */
  spanNow: number;
  eps: number;
  atRest: number;
  apply: (el: HTMLElement, open: number, signed: number, box: StageBox) => void;
  /** Document-space centre of the anchor, and its height. Measured at layout. */
  cy: number;
  h: number;
  last: number;
  lastTop: number;
}

/** The report from `scan`. See the method. */
export interface Scan {
  cuts: number;
  onScreen: number;
  /** Cuts larger than the covered photograph. Any of these can show plaster. */
  oversize: number;
  /** On-screen cuts whose drift is being cut short at some phase. */
  pinned: number;
  /** The worst fraction of a cut's own cycle spent pinned. */
  worstPinned: number;
  /** The name of the worst offender, for a message. */
  worst: string;
  /** Every pinned cut by tag, and how much of its cycle it loses. */
  tags: Record<string, number>;
}

const mod = (a: number, n: number) => ((a % n) + n) % n;
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/**
 * The viewport the page is actually laid out in.
 *
 * Not `window.innerWidth`/`innerHeight`. Every cut on this page is either in
 * normal flow or `position: fixed`, and both of those are measured against the
 * layout viewport — `documentElement.clientWidth`/`clientHeight`. On a phone
 * `innerHeight` is the *visual* viewport, which shrinks and grows as the URL
 * bar comes and goes while a `fixed; inset: 0` element does not move at all. A
 * wall registered to the visual viewport therefore stops covering the cut that
 * is exactly the size of the screen the moment the bar appears, and the hole
 * shows plaster down one edge — the failure `CutOpts.viewport` exists to
 * prevent, arriving by the other door. Reading the box the elements are in
 * cannot disagree with them.
 *
 * It also matters in the preview pane, where `innerWidth` reports the pane and
 * `clientWidth` reports the emulated phone, and the two are not the same.
 */
function layoutViewport(): { vw: number; vh: number } {
  const d = document.documentElement;
  return { vw: d.clientWidth, vh: d.clientHeight };
}

/**
 * Which way the drift is allowed to go, 0 for down and 1 for across.
 *
 * A cover fit has slack in exactly one direction, and which one depends on the
 * shape of the screen. On a wide screen these photographs are a little taller
 * than they need to be and a great deal too narrow: a cut can slide up and
 * down and has nowhere at all to go sideways. Hold the same screen upright and
 * it reverses — the photograph becomes half as wide again as the viewport and
 * exactly as tall, so a cut has hundreds of pixels of room across and none
 * whatsoever down.
 *
 * The cuts declare their drift vertically, because that is the shape of a wide
 * screen. On a phone the clamp was taking almost all of it straight back off
 * again — `scan` reported letters pinned for their whole cycle, which is to say
 * standing still, which is to say the resting wall was frozen on exactly the
 * device most people will see it on.
 *
 * So the drift is turned to face the room. This is the fraction of each cut's
 * declared travel spent sideways instead of down; the number of pixels it
 * travels, its count, its phase, the agreement it comes home to and the gain
 * that scales it are all untouched. It is the same motion, pointed at the part
 * of the photograph there is room to reach.
 */
function swingOf(vw: number, vh: number, bw: number, bh: number): number {
  const roomX = Math.max(0, bw - vw);
  const roomY = Math.max(0, bh - vh);
  // The +1 keeps a square-ish fit — where there is no room either way and it
  // does not matter which axis is chosen — from dividing by zero.
  return roomX / (roomX + roomY + 1);
}

export class Wall {
  private cuts = new Set<Cut>();
  private fits = new Set<Fit>();
  private stages = new Set<Stage>();
  private onLayoutFns = new Set<() => void>();

  private srcs: string[];
  /** Intrinsic sizes, known up front so the very first frame cover-fits
   *  correctly instead of guessing an aspect and correcting on decode. */
  private dims: { w: number; h: number }[];
  private imgs: HTMLImageElement[] = [];
  private idx = -1;

  private lastKey = "";
  private layoutRaf = 0;
  private lastW = -1;

  /** 0–1. 1 pulls every cut into register at once — the record arriving. */
  snap = 0;

  /**
   * Every drift on the page, scaled at once. 1 is the full amplitude each cut
   * asked for; below 1 the same motion, quieter. Never above 1: the clamp has
   * only ever been proved safe for the amplitudes the cuts declare.
   */
  gain = 1;

  /** Pulses the room stays the same room. Kept a multiple of AGREE. */
  swap: number = SWAP_REST;

  constructor(photos: readonly { src: string; w: number; h: number }[]) {
    this.srcs = photos.map((p) => p.src);
    this.dims = photos.map((p) => ({ w: p.w, h: p.h }));
  }

  /** Idempotent: safe under StrictMode's double mount. */
  preload() {
    if (this.imgs.length || typeof window === "undefined") return;
    this.imgs = this.srcs.map((s) => {
      const im = new Image();
      im.decoding = "async";
      im.src = s;
      return im;
    });
  }

  addCut(el: HTMLElement, o: CutOpts): () => void {
    const c: Cut = {
      el,
      cycle: o.cycle,
      ampX: o.ampX ?? 0,
      ampY: o.ampY ?? 0.3,
      fixed: !!o.fixed,
      viewport: !!o.viewport,
      tag: o.tag ?? el.className.split(/\s+/)[0] ?? "cut",
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      size: "",
    };
    this.cuts.add(c);
    if (this.idx >= 0) el.style.backgroundImage = `url("${this.srcs[this.idx]}")`;
    this.requestLayout();
    return () => {
      this.cuts.delete(c);
    };
  }

  addFit(el: HTMLElement, o: FitOpts): () => void {
    const f: Fit = {
      el,
      wFrac: o.wFrac,
      hFrac: o.hFrac ?? 0,
      hPx: o.hPx ?? null,
      maxPx: o.maxPx ?? 100000,
      minPx: o.minPx ?? 18,
    };
    this.fits.add(f);
    this.requestLayout();
    return () => {
      this.fits.delete(f);
    };
  }

  /**
   * A scroll-driven set piece. The wall already knows the scroll position and
   * already runs once a frame, so a stage costs three subtractions and — only
   * when the number has actually moved — one style write. There is no scroll
   * listener anywhere on this page.
   */
  addStage(o: StageOpts): () => void {
    const span = o.span ?? 0.62;
    const st: Stage = {
      anchor: o.anchor,
      el: o.target ?? o.anchor,
      span,
      spanNow: typeof span === "number" ? span : 0.62,
      eps: o.eps ?? 0.005,
      atRest: o.atRest ?? 1,
      apply: o.apply,
      cy: 0,
      h: 0,
      last: -1,
      lastTop: -1e9,
    };
    this.stages.add(st);
    this.requestLayout();
    return () => {
      this.stages.delete(st);
    };
  }

  onLayout(fn: () => void): () => void {
    this.onLayoutFns.add(fn);
    return () => {
      this.onLayoutFns.delete(fn);
    };
  }

  requestLayout() {
    if (typeof window === "undefined" || this.layoutRaf) return;
    this.layoutRaf = requestAnimationFrame(() => {
      this.layoutRaf = 0;
      this.layout();
    });
  }

  cancelPendingLayout() {
    if (this.layoutRaf) {
      cancelAnimationFrame(this.layoutRaf);
      this.layoutRaf = 0;
    }
  }

  /** True if the viewport width has changed since the last layout. */
  widthChanged(): boolean {
    return document.documentElement.clientWidth !== this.lastW;
  }

  /**
   * Display type is never guessed. Set it to a known size, measure what that
   * actually came out as, scale it to the room it has, then read the geometry
   * back for the cuts. Idempotent, so it can be run as often as it likes.
   */
  layout() {
    if (typeof window === "undefined") return;
    const { vw, vh } = layoutViewport();
    this.lastW = vw;

    for (const f of this.fits) {
      const box = f.el.parentElement;
      if (!box) continue;

      // Read the room with the type collapsed to nothing. If the parent's
      // height comes from this element, that height reads as zero and the
      // height constraint is skipped — otherwise the fit chases itself down to
      // nothing, a pass at a time, and the word quietly disappears.
      f.el.style.fontSize = "0px";
      const availW = box.clientWidth * f.wFrac;
      const availH = f.hFrac > 0 ? box.clientHeight * f.hFrac : 0;

      f.el.style.fontSize = "100px";
      if (availW < 8) continue;

      const r = f.el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;

      const byW = (availW / r.width) * 100;
      // A height target sets the size and the width only ever pulls it back.
      let size = f.hPx ? Math.min((f.hPx(vw, vh) / r.height) * 100, byW) : byW;
      if (availH > 0) size = Math.min(size, (availH / r.height) * 100);
      size = Math.min(size, f.maxPx);
      f.el.style.fontSize = Math.max(f.minPx, size).toFixed(2) + "px";
    }

    const sx = window.scrollX;
    const sy = window.scrollY;
    for (const c of this.cuts) {
      // A viewport cut is measured in `frame` against the live viewport. See
      // CutOpts.viewport for why it must not be measured here.
      if (c.viewport) continue;
      const r = c.el.getBoundingClientRect();
      c.x = c.fixed ? r.left : r.left + sx;
      c.y = c.fixed ? r.top : r.top + sy;
      c.w = r.width;
      c.h = r.height;
    }

    for (const st of this.stages) {
      const r = st.anchor.getBoundingClientRect();
      st.cy = r.top + sy + r.height / 2;
      st.h = r.height;
      st.spanNow = typeof st.span === "number" ? st.span : st.span(vw, vh);
      st.last = -1;
      st.lastTop = -1e9;
    }

    this.lastKey = "";
    this.onLayoutFns.forEach((fn) => fn());
  }

  /**
   * One frame. Reads nothing from the DOM and writes two properties per cut,
   * and only when something has actually changed.
   */
  frame(s: ClockState) {
    if (typeof window === "undefined") return;
    const step = Math.max(0, s.step);

    const n = this.srcs.length;
    if (n > 0) {
      const want = Math.floor(step / this.swap) % n;
      if (want !== this.idx) {
        this.idx = want;
        const url = `url("${this.srcs[want]}")`;
        this.cuts.forEach((c) => {
          c.el.style.backgroundImage = url;
        });
        this.lastKey = "";
      }
    }

    const { vw, vh } = layoutViewport();
    const im = this.imgs[this.idx];
    const dim = this.dims[this.idx];
    const iw = im && im.naturalWidth > 0 ? im.naturalWidth : dim ? dim.w : 1600;
    const ih = im && im.naturalHeight > 0 ? im.naturalHeight : dim ? dim.h : 1066;

    // The photograph covers the viewport, once, for every cut on the page.
    const sc = Math.max(vw / iw, vh / ih);
    const bw = iw * sc;
    const bh = ih * sc;
    const ox = (vw - bw) / 2;
    const oy = (vh - bh) / 2;
    const swing = swingOf(vw, vh, bw, bh);

    const sx = window.scrollX;
    const sy = window.scrollY;

    // The set pieces. They read the scroll and write how far a hole is open;
    // they never touch where the photograph behind it is sampled from.
    this.runStages(vh, sy, s.reduced);

    // Reduced motion: hold everything in register. The page is then a still
    // photograph seen through the wall, which is the resting truth of it.
    const reg = s.reduced ? 1 : this.snap;
    const gain = s.reduced ? 0 : clamp(this.gain, 0, 1);

    const key =
      `${step}|${sx}|${sy}|${vh}|${Math.round(bw)}|${Math.round(bh)}` +
      `|${reg.toFixed(3)}|${gain.toFixed(3)}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    const sizeStr = `${bw.toFixed(1)}px ${bh.toFixed(1)}px`;

    for (const c of this.cuts) {
      if (c.size !== sizeStr) {
        c.el.style.backgroundSize = sizeStr;
        c.size = sizeStr;
      }
      const cw = c.viewport ? vw : c.w;
      const ch = c.viewport ? vh : c.h;
      const m = c.cycle > 0 ? mod(step, c.cycle) / c.cycle : 0;
      const k = m * (1 - reg) * gain;
      // The travel this cut asked for, turned to face the room. See `swingOf`.
      const travel = k * c.ampY * bh;
      const dx = k * c.ampX * bw + travel * swing;
      const dy = travel * (1 - swing);
      const vx = c.viewport ? 0 : c.fixed ? c.x : c.x - sx;
      const vy = c.viewport ? 0 : c.fixed ? c.y : c.y - sy;
      // Keep the sampled window inside the photograph. Drift plus scroll can
      // otherwise carry a cut off the edge of the image, and since the image
      // does not repeat, the hole shows plaster and the type vanishes.
      //
      // The lower bound is never allowed above zero. If a cut ever did come out
      // wider or taller than the covered photograph — a stale measurement, a
      // viewport that changed between frames — the two bounds would cross and
      // the clamp would place the image *away* from the corner, which is the
      // blank it exists to prevent. Pinned to the corner it is at worst short
      // along one edge, and only until the next measurement.
      const px = clamp(ox - vx - dx, cw < bw ? cw - bw : 0, 0);
      const py = clamp(oy - vy - dy, ch < bh ? ch - bh : 0, 0);
      c.el.style.backgroundPosition = `${px.toFixed(1)}px ${py.toFixed(1)}px`;
    }
  }

  private runStages(vh: number, sy: number, reduced: boolean) {
    if (!this.stages.size) return;
    for (const st of this.stages) {
      const top = st.cy - st.h / 2 - sy;
      let open: number;
      let signed: number;
      if (reduced) {
        open = st.atRest;
        signed = 0;
      } else {
        signed = clamp((st.cy - sy - vh * 0.5) / (vh * st.spanNow), -1, 1);
        const near = 1 - Math.abs(signed);
        open = near * near * (3 - 2 * near);
      }
      // Nothing to say unless the number moved, or the anchor did — an effect
      // sized to the anchor has to follow it even while it is holding shut.
      if (
        st.last >= 0 &&
        Math.abs(open - st.last) < st.eps &&
        Math.abs(top - st.lastTop) < 1
      ) {
        continue;
      }
      st.last = open;
      st.lastTop = top;
      st.apply(st.el, open, signed, { top, height: st.h, vh });
    }
  }

  /**
   * The clamp audit, and the reason this method exists at all.
   *
   * A cut once drifted far enough to sample off the edge of the photograph.
   * The image does not repeat, so the hole showed plaster and the type in it
   * disappeared — the booking address, on that occasion. The clamp in `frame`
   * stops that, but only while two things hold, and both are checked here:
   *
   *   `oversize`  no cut may be larger than the covered photograph. If one is,
   *               the clamp's own bounds cross over and it will happily place
   *               the image away from the corner, which is the blank.
   *   `pinned`    a cut whose drift is being cut short is not blank, but it is
   *               frozen where it should be moving. Worth watching; a handful
   *               near the very top and bottom of the screen is normal, since
   *               a hole at the edge of the wall has the edge of the room
   *               behind it and nowhere left to go.
   *
   * Sweep it across scroll positions, viewport sizes and gains. It walks every
   * phase of every cut's cycle, so one call covers every frame that cut can
   * ever be in at this scroll position.
   */
  scan(gain = this.gain): Scan {
    const out: Scan = {
      cuts: this.cuts.size,
      onScreen: 0,
      oversize: 0,
      pinned: 0,
      worstPinned: 0,
      worst: "",
      tags: {},
    };
    if (typeof window === "undefined") return out;

    const { vw, vh } = layoutViewport();
    const dim = this.dims[Math.max(0, this.idx)];
    const im = this.imgs[Math.max(0, this.idx)];
    const iw = im && im.naturalWidth > 0 ? im.naturalWidth : dim ? dim.w : 1600;
    const ih = im && im.naturalHeight > 0 ? im.naturalHeight : dim ? dim.h : 1066;
    const sc = Math.max(vw / iw, vh / ih);
    const bw = iw * sc;
    const bh = ih * sc;
    const ox = (vw - bw) / 2;
    const oy = (vh - bh) / 2;
    // The same rotation `frame` applies, or the audit would be auditing motion
    // the page does not have.
    const swing = swingOf(vw, vh, bw, bh);
    const sx = window.scrollX;
    const sy = window.scrollY;
    const g = clamp(gain, 0, 1);
    const STEPS = 48;

    for (const c of this.cuts) {
      const cw = c.viewport ? vw : c.w;
      const ch = c.viewport ? vh : c.h;
      if (cw < 1 || ch < 1) continue;
      if (cw > bw + 0.5 || ch > bh + 0.5) {
        out.oversize++;
        out.tags[`OVERSIZE ${c.tag}`] = 1;
        out.worst = c.tag;
        continue;
      }
      const vx = c.viewport ? 0 : c.fixed ? c.x : c.x - sx;
      const vy = c.viewport ? 0 : c.fixed ? c.y : c.y - sy;
      if (vy > vh || vy + ch < 0) continue;
      out.onScreen++;

      let hit = 0;
      for (let i = 0; i < STEPS; i++) {
        const k = (i / STEPS) * g;
        const travel = k * c.ampY * bh;
        const wx = ox - vx - (k * c.ampX * bw + travel * swing);
        const wy = oy - vy - travel * (1 - swing);
        const px = clamp(wx, cw < bw ? cw - bw : 0, 0);
        const py = clamp(wy, ch < bh ? ch - bh : 0, 0);
        if (Math.abs(px - wx) > 0.5 || Math.abs(py - wy) > 0.5) hit++;
      }
      if (hit === 0) continue;
      out.pinned++;
      const frac = hit / STEPS;
      out.tags[c.tag] = Math.max(out.tags[c.tag] ?? 0, frac);
      if (frac > out.worstPinned) {
        out.worstPinned = frac;
        out.worst = c.tag;
      }
    }
    return out;
  }
}
