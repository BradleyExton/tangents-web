"use client";

/**
 * The hero: a dark room lit only by the camera.
 *
 * Three bulbs on counts of six, seven and eleven, each with its own photograph
 * thrown over the whole frame. Two coming round together is a whiteout and the
 * wordmark stops being lit and becomes a hole in the light. All three is every
 * four hundred and sixty-two counts, and when it happens the room burns to a
 * negative for one frame.
 *
 * Nothing here waits for audio. The clock is running the instant the page
 * renders; pressing play swaps its timebase for the record's and throws every
 * bulb at once.
 *
 * ── how the type survives the bulbs ──────────────────────────────────────
 *
 * A photographer does not turn the light off to make a caption readable. He
 * burns the corner of the print down, or he puts the caption where the light
 * does not reach. Both of those need to know how bright it actually is there,
 * so this file keeps a light meter.
 *
 * `sim` is a 32x18 grid of RGB that runs *exactly* the same arithmetic as the
 * canvas: the same dim toward cyanotype every frame, the same `lighter` adds
 * when a bulb fires, the same whiteouts, the same burn to negative. Each bulb's
 * contribution is pre-measured off its own baked photograph at build time. No
 * readback, no getImageData in a frame, and it is a measurement of the real
 * photographs rather than a guess about them.
 *
 * It is kept twice over, as an interval — a bright bound built from the per-cell
 * *maximum* of each photograph and a dim bound from the per-cell *minimum*. One
 * grid is not enough: a scrim has to answer for the brightest pixel under the
 * type, and an inversion has to answer for the darkest, and a downsample that
 * is honest about one lies about the other. Every operation is monotonic, so
 * both bounds run the same code; the negative is the one that swaps them.
 *
 * From that meter, two things:
 *
 *   the burns   Three feathered scrims — a graduated one down from the top, one
 *               up from the bottom, and a soft oval behind the caption stack.
 *               Each one's opacity is solved every frame for the least darkness
 *               that puts its own patch of room under the luminance at which
 *               magnesium type reaches 4.5:1. Usually that is zero and you see
 *               nothing. The bulbs are untouched; only the corners give way.
 *
 * ── the room at rest, and the room with the record in it ─────────────────
 *
 * Nothing here is switched on by the music; all three bulbs are firing on the
 * first frame. What the record changes is how hard the room is worked. `live`
 * is zero at rest and rises with the record's heat, and it drives four things
 * at once: the bulbs strike harder, the room cools toward cyanotype faster, an
 * extra exposure lands on top of the count wherever the record hits hard, and
 * the burn to negative — every four hundred and sixty-two counts at rest, which
 * is once in a minute and a half — comes within reach on any coincidence in a
 * loud passage. It is rate-limited to one in a couple of seconds; a full-frame
 * inversion is a big thing to do to somebody twice.
 *
 * Every one of those goes through the light meter below, because they all go
 * through `fire`, `whiteout` and `simNegate`. The burns are solved from the
 * same arithmetic whether the record is running or not, so the type holds its
 * ratio in exactly the state where somebody is most likely to be reading.
 *
 *   the wordmark  It flips polarity rather than hiding behind anything: night
 *               with a magnesium halo when the light is on it, magnesium when
 *               it is not. The flip is decided on the *dimmest* cell the word
 *               covers, not the brightest — a hole in the light is only honest
 *               if the light is behind all of it, and a photograph is mottled.
 *               So a coincidence now blooms the middle of the frame as well as
 *               flashing the whole of it, which is what actually blows the word
 *               out; the rest of the time it stays magnesium over a burn of its
 *               own, held at 3:1 for display type rather than 4.5:1.
 */

import { useEffect, useRef } from "react";
import { BAND, LINKS, PHOTOS, TAGLINE, isPending } from "@/lib/content";
import { useTransport, type Clock } from "@/lib/useClock";
import { useRig } from "./Room";
import styles from "@/app/flash/flash.module.css";

interface Bulb {
  src: string;
  /** Fires when the count comes round to zero. */
  cyc: number;
  amp: number;
  hot: HTMLCanvasElement | null;
  /** Per-cell maximum and minimum RGB of `hot`, cover-fitted. See the header. */
  gridHi: Float32Array | null;
  gridLo: Float32Array | null;
}

/* ── the light meter ─────────────────────────────────────────────────── */

/** Meter resolution. 32x18 cells is roughly glyph-sized on a laptop. */
const GX = 32;
const GY = 18;
/** Supersampling inside a cell, so a highlight is taken as a max, not a mean. */
const SS = 4;

/** The room's dim, per frame — identical to the fillRect the canvas gets. The
 *  second is where it goes with the record at full tilt: exposures cool toward
 *  cyanotype faster, so the frame turns over oftener. */
const DIM_A = 0.145;
const DIM_A_LIVE = 0.183;
const DIM_RGB = [9, 14, 38] as const;
const NIGHT_RGB = [4, 6, 15] as const;
const MAG_RGB = [255, 252, 242] as const;

/** sRGB -> linear, once. */
const SRGB = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const v = i / 255;
  SRGB[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}
const lum = (r: number, g: number, b: number) =>
  0.2126 * SRGB[r < 0 ? 0 : r > 255 ? 255 : r | 0] +
  0.7152 * SRGB[g < 0 ? 0 : g > 255 ? 255 : g | 0] +
  0.0722 * SRGB[b < 0 ? 0 : b > 255 ? 255 : b | 0];

const contrast = (a: readonly number[], b: readonly number[]) => {
  const x = lum(a[0], a[1], a[2]) + 0.05;
  const y = lum(b[0], b[1], b[2]) + 0.05;
  return x > y ? x / y : y / x;
};

/**
 * The page-wide wash is a screen of magnesium over the whole document — over
 * the type as much as over the room — so anything measuring itself has to be
 * measured through it. Both sides of every comparison below go through this.
 */
const washed = (c: readonly number[], o: number): number[] =>
  o <= 0.002
    ? [c[0], c[1], c[2]]
    : [c[0] * (1 - o) + 255 * o, c[1] * (1 - o) + 255 * o, c[2] * (1 - o) + 254 * o];

/** WCAG: body copy. Everything small in the hero is held at or above this. */
const NEED_SMALL = 4.5;
/** WCAG: display type. The wordmark is a hundred pixels tall. */
const NEED_DISPLAY = 3;
/**
 * Turn the wordmark into a hole in the light once the inversion is *comfortably*
 * legible against the dimmest cell under it, and give it back when it is merely
 * adequate. The gap is the hysteresis; both ends are above the 3:1 it owes.
 */
const FLIP_ON = 4;
const FLIP_OFF = 3.2;

/**
 * The burns' own geometry, which has to be known here as well as in the
 * stylesheet — a scrim solved for one piece of type feathers out over its
 * neighbours, and the wordmark's polarity has to be decided against what is
 * behind it *after* they have all had their say. Keep in step with .burnT,
 * .burnB and .burnM.
 */
const BURN_T = { h: 0.48, full: 0.24, mid: 0.56, midA: 0.55 };
const BURN_B = { h: 0.54, full: 0.3, mid: 0.62, midA: 0.55 };
const BURN_M = { infY: 1.2, infX: 0.8, full: 0.55, mid: 0.76, midA: 0.6 };

const ramp = (t: number, a0: number, t0: number, a1: number, t1: number) =>
  a0 + ((a1 - a0) * (t - t0)) / (t1 - t0);

function PlayControl({ clock }: { clock: Clock }) {
  const playing = useTransport(clock);
  return (
    <button
      type="button"
      className={`${styles.play}${playing ? ` ${styles.on}` : ""}`}
      onClick={() => clock.toggle()}
    >
      <span className={styles.bulb} aria-hidden="true" />
      <span>{playing ? "Pause" : "Play the record"}</span>
    </button>
  );
}

/** A link the band has not supplied yet. Said as a fact about the page. */
function Unresolved({ label, className }: { label: string; className?: string }) {
  return (
    <span className={`${styles.unset}${className ? ` ${className}` : ""}`}>
      {label}
      <span className={styles.vh}> — not linked on this sheet</span>
    </span>
  );
}

export function Stage({ clock }: { clock: Clock }) {
  const stageRef = useRef<HTMLElement>(null);
  const cvsRef = useRef<HTMLCanvasElement>(null);
  const wordRef = useRef<HTMLHeadingElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const capWrapRef = useRef<HTMLDivElement>(null);
  const botRef = useRef<HTMLDivElement>(null);
  const burnTRef = useRef<HTMLDivElement>(null);
  const burnBRef = useRef<HTMLDivElement>(null);
  const burnMRef = useRef<HTMLDivElement>(null);
  const burnWRef = useRef<HTMLDivElement>(null);
  const rig = useRig();

  useEffect(() => {
    const cvs = cvsRef.current;
    const stage = stageRef.current;
    const word = wordRef.current;
    if (!cvs || !stage || !word) return;
    const ctx = cvs.getContext("2d");
    if (!ctx) return;

    const bulbs: Bulb[] = [
      { src: PHOTOS.groupSuits.src, cyc: 6, amp: 0.6, hot: null, gridHi: null, gridLo: null },
      { src: PHOTOS.masksGuns.src, cyc: 7, amp: 0.55, hot: null, gridHi: null, gridLo: null },
      { src: PHOTOS.blindfold.src, cyc: 11, amp: 0.64, hot: null, gridHi: null, gridLo: null },
    ];

    let W = 0;
    let H = 0;
    let built = false;
    let visible = true;
    let staticDone = false;
    let blownNow = false;
    /** 0 at rest, up with the record. See the header. */
    let live = 0;
    /** When the room last burned to a negative, so it cannot chatter. */
    let lastNeg = -9999;

    /* ── meter state ─────────────────────────────────────────────── */

    const N = GX * GY * 3;
    /** The bright bound and the dim bound. Same arithmetic, different grids. */
    const simHi = new Float32Array(N);
    const simLo = new Float32Array(N);
    let gridCvs: HTMLCanvasElement | null = null;
    let gridCtx: CanvasRenderingContext2D | null = null;

    const simReset = () => {
      for (let i = 0; i < N; i += 3) {
        simHi[i] = simLo[i] = NIGHT_RGB[0];
        simHi[i + 1] = simLo[i + 1] = NIGHT_RGB[1];
        simHi[i + 2] = simLo[i + 2] = NIGHT_RGB[2];
      }
    };
    simReset();

    const simDim = (dimA: number) => {
      const k = 1 - dimA;
      const a0 = DIM_RGB[0] * dimA;
      const a1 = DIM_RGB[1] * dimA;
      const a2 = DIM_RGB[2] * dimA;
      for (let i = 0; i < N; i += 3) {
        simHi[i] = simHi[i] * k + a0;
        simLo[i] = simLo[i] * k + a0;
        simHi[i + 1] = simHi[i + 1] * k + a1;
        simLo[i + 1] = simLo[i + 1] * k + a1;
        simHi[i + 2] = simHi[i + 2] * k + a2;
        simLo[i + 2] = simLo[i + 2] * k + a2;
      }
    };

    /** `lighter` with a photograph. */
    const simAddGrid = (hi: Float32Array, lo: Float32Array, a: number) => {
      for (let i = 0; i < N; i++) {
        let v = simHi[i] + hi[i] * a;
        simHi[i] = v > 255 ? 255 : v;
        v = simLo[i] + lo[i] * a;
        simLo[i] = v > 255 ? 255 : v;
      }
    };

    /** `lighter` with a flat colour — the whiteouts, the blue heat flood. */
    const simAddFlat = (r: number, g: number, b: number, a: number) => {
      const d = [r * a, g * a, b * a];
      for (let i = 0; i < N; i += 3) {
        for (let c = 0; c < 3; c++) {
          let v = simHi[i + c] + d[c];
          simHi[i + c] = v > 255 ? 255 : v;
          v = simLo[i + c] + d[c];
          simLo[i + c] = v > 255 ? 255 : v;
        }
      }
    };

    /**
     * `difference` against magnesium — the burn to negative. v -> C - v is
     * monotonically decreasing over the range, so the interval turns over: the
     * dim bound becomes the bright one.
     */
    const simNegate = () => {
      for (let i = 0; i < N; i += 3) {
        for (let c = 0; c < 3; c++) {
          const C = MAG_RGB[c];
          const hi = Math.abs(C - simLo[i + c]);
          const lo = Math.abs(C - simHi[i + c]);
          simHi[i + c] = hi > lo ? hi : lo;
          simLo[i + c] = hi > lo ? lo : hi;
        }
      }
    };

    interface Box {
      x: number;
      y: number;
      w: number;
      h: number;
    }
    const boxes: { word: Box; top: Box; cap: Box; bot: Box } = {
      word: { x: 0, y: 0, w: 0, h: 0 },
      top: { x: 0, y: 0, w: 0, h: 0 },
      cap: { x: 0, y: 0, w: 0, h: 0 },
      bot: { x: 0, y: 0, w: 0, h: 0 },
    };

    const measureBoxes = () => {
      const base = cvs.getBoundingClientRect();
      const put = (el: Element | null, into: Box) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        into.x = r.left - base.left;
        into.y = r.top - base.top;
        into.w = r.width;
        into.h = r.height;
      };
      put(word, boxes.word);
      put(topRef.current, boxes.top);
      put(capWrapRef.current, boxes.cap);
      put(botRef.current, boxes.bot);
    };

    /**
     * `l` is the brightest the room can be anywhere the box touches — read off
     * the bright bound, dilated by a cell for glyph edges and halation, and it
     * is what a scrim has to answer for. `lo` is the dimmest, read off the dim
     * bound over the cells the box actually covers, and it is what an inversion
     * has to answer for.
     */
    const peak = (b: Box) => {
      const cw = W / GX;
      const ch = H / GY;
      let x0 = Math.floor(b.x / cw);
      let x1 = Math.floor((b.x + b.w) / cw);
      let y0 = Math.floor(b.y / ch);
      let y1 = Math.floor((b.y + b.h) / ch);
      if (x0 < 0) x0 = 0;
      if (y0 < 0) y0 = 0;
      if (x1 > GX - 1) x1 = GX - 1;
      if (y1 > GY - 1) y1 = GY - 1;
      let lo = 1;
      let dr = 0;
      let dg = 0;
      let db = 0;
      let dx = 0;
      let dy = 0;
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          const k = (cy * GX + cx) * 3;
          const l = lum(simLo[k], simLo[k + 1], simLo[k + 2]);
          if (l < lo) {
            lo = l;
            dr = simLo[k];
            dg = simLo[k + 1];
            db = simLo[k + 2];
            dx = (cx + 0.5) * cw;
            dy = (cy + 0.5) * ch;
          }
        }
      }
      if (x0 > 0) x0--;
      if (y0 > 0) y0--;
      if (x1 < GX - 1) x1++;
      if (y1 < GY - 1) y1++;
      let bl = 0;
      let br = 0;
      let bg = 0;
      let bb = 0;
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          const k = (cy * GX + cx) * 3;
          const l = lum(simHi[k], simHi[k + 1], simHi[k + 2]);
          if (l > bl) {
            bl = l;
            br = simHi[k];
            bg = simHi[k + 1];
            bb = simHi[k + 2];
          }
        }
      }
      return { hi: [br, bg, bb], dim: [dr, dg, db], dimX: dx, dimY: dy };
    };

    type Patch = { hi: number[]; dim: number[]; dimX: number; dimY: number };

    /**
     * How much night the other three scrims are laying over one point. The
     * caption's oval feathers up into the wordmark and the top graduate reaches
     * down to it; magnesium type does not care, but an inverted wordmark cares
     * a great deal, so it is measured rather than assumed away.
     */
    const veil = (x: number, y: number) => {
      let keep = 1;

      const ot = burn.t;
      if (ot > 0) {
        const hb = BURN_T.h * H;
        if (y <= hb) {
          const t = y / hb;
          const a =
            t <= BURN_T.full
              ? 1
              : t <= BURN_T.mid
                ? ramp(t, 1, BURN_T.full, BURN_T.midA, BURN_T.mid)
                : ramp(t, BURN_T.midA, BURN_T.mid, 0, 1);
          keep *= 1 - a * ot;
        }
      }

      const ob = burn.b;
      if (ob > 0) {
        const hb = BURN_B.h * H;
        const u = (H - y) / hb;
        if (u >= 0 && u <= 1) {
          const a =
            u <= BURN_B.full
              ? 1
              : u <= BURN_B.mid
                ? ramp(u, 1, BURN_B.full, BURN_B.midA, BURN_B.mid)
                : ramp(u, BURN_B.midA, BURN_B.mid, 0, 1);
          keep *= 1 - a * ob;
        }
      }

      const om = burn.m;
      const c = boxes.cap;
      if (om > 0 && c.w > 1) {
        const rx = (c.w * (1 + 2 * BURN_M.infX)) / 2;
        const ry = (c.h * (1 + 2 * BURN_M.infY)) / 2;
        const px = (x - (c.x + c.w / 2)) / rx;
        const py = (y - (c.y + c.h / 2)) / ry;
        const r = Math.sqrt(px * px + py * py);
        if (r < 1) {
          const a =
            r <= BURN_M.full
              ? 1
              : r <= BURN_M.mid
                ? ramp(r, 1, BURN_M.full, BURN_M.midA, BURN_M.mid)
                : ramp(r, BURN_M.midA, BURN_M.mid, 0, 1);
          keep *= 1 - a * om;
        }
      }

      return 1 - keep;
    };

    /**
     * The least night-coloured scrim that gets `text` to `need` against the
     * brightest thing under it, measured through the wash. Nine bisections on
     * the real ratio — no proxy, no threshold table.
     */
    const solveBurn = (p: Patch, text: readonly number[], need: number, wo: number) => {
      const tx = washed(text, wo);
      if (contrast(tx, washed(p.hi, wo)) >= need) return 0;
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 9; i++) {
        const a = (lo + hi) / 2;
        const bg = washed(
          [
            p.hi[0] * (1 - a) + NIGHT_RGB[0] * a,
            p.hi[1] * (1 - a) + NIGHT_RGB[1] * a,
            p.hi[2] * (1 - a) + NIGHT_RGB[2] * a,
          ],
          wo,
        );
        if (contrast(tx, bg) < need) lo = a;
        else hi = a;
      }
      // The scrims feather, so the alpha under the type is a shade less than the
      // element's own opacity. Ask for a little more than the solver wants.
      return Math.min(1, hi / 0.92);
    };

    /** Burns attack on the frame the light lands and release over about a third
     *  of a second, so they never chatter and never lag a bulb. */
    const burn = { t: 0, m: 0, b: 0, w: 0 };
    const written = { t: -1, m: -1, b: -1, w: -1 };
    const RELEASE = 3.2;

    const pushBurn = (
      el: HTMLDivElement | null,
      key: "t" | "m" | "b" | "w",
      want: number,
      dt: number,
    ) => {
      const decayed = burn[key] * Math.exp(-dt * RELEASE);
      burn[key] = want > decayed ? want : decayed;
      if (burn[key] < 0.004) burn[key] = 0;
      if (el && Math.abs(burn[key] - written[key]) > 0.006) {
        el.style.opacity = burn[key].toFixed(3);
        written[key] = burn[key];
      }
    };

    /* ── the canvas ──────────────────────────────────────────────── */

    /** Grayscale and contrast baked once; a frame is only drawImage calls. */
    const bake = (im: HTMLImageElement) => {
      const c = document.createElement("canvas");
      c.width = im.naturalWidth;
      c.height = im.naturalHeight;
      const g = c.getContext("2d");
      if (!g) return null;
      g.filter = "grayscale(1) contrast(1.6) brightness(1.06)";
      g.drawImage(im, 0, 0);
      g.filter = "none";
      return c;
    };

    const fit = (iw: number, ih: number, w: number, h: number) => {
      const s = Math.max(w / iw, h / ih);
      const cw = w / s;
      const ch = h / s;
      return { x: (iw - cw) / 2, y: (ih - ch) / 2, w: cw, h: ch };
    };

    /** Pre-measure a bulb's photograph into meter cells, at the current fit. */
    const buildGrid = (b: Bulb) => {
      b.gridHi = null;
      b.gridLo = null;
      if (!b.hot || W < 2 || H < 2) return;
      if (!gridCvs) {
        gridCvs = document.createElement("canvas");
        gridCvs.width = GX * SS;
        gridCvs.height = GY * SS;
        gridCtx = gridCvs.getContext("2d", { willReadFrequently: true });
      }
      if (!gridCtx) return;
      const f = fit(b.hot.width, b.hot.height, W, H);
      gridCtx.clearRect(0, 0, GX * SS, GY * SS);
      gridCtx.drawImage(b.hot, f.x, f.y, f.w, f.h, 0, 0, GX * SS, GY * SS);
      const d = gridCtx.getImageData(0, 0, GX * SS, GY * SS).data;
      const hi = new Float32Array(N);
      const lo = new Float32Array(N);
      const rowW = GX * SS;
      for (let cy = 0; cy < GY; cy++) {
        for (let cx = 0; cx < GX; cx++) {
          const mx = [0, 0, 0];
          const mn = [255, 255, 255];
          for (let sy = 0; sy < SS; sy++) {
            const row = (cy * SS + sy) * rowW;
            for (let sx = 0; sx < SS; sx++) {
              const i = (row + cx * SS + sx) * 4;
              for (let c = 0; c < 3; c++) {
                const v = d[i + c];
                if (v > mx[c]) mx[c] = v;
                if (v < mn[c]) mn[c] = v;
              }
            }
          }
          const k = (cy * GX + cx) * 3;
          for (let c = 0; c < 3; c++) {
            hi[k + c] = mx[c];
            lo[k + c] = mn[c];
          }
        }
      }
      b.gridHi = hi;
      b.gridLo = lo;
    };

    const fire = (b: Bulb, gain: number, jx = 0, jy = 0, sc = 1) => {
      if (!b.hot || !built) return;
      const f = fit(b.hot.width, b.hot.height, W, H);
      const dw = W * sc;
      const dh = H * sc;
      const a = Math.min(1, b.amp * gain);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = a;
      ctx.drawImage(b.hot, f.x, f.y, f.w, f.h, (W - dw) / 2 + jx, (H - dh) / 2 + jy, dw, dh);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      if (b.gridHi && b.gridLo) simAddGrid(b.gridHi, b.gridLo, a);
    };

    const whiteout = (a: number) => {
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(255,252,242,${a.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
      simAddFlat(MAG_RGB[0], MAG_RGB[1], MAG_RGB[2], a);
    };

    /**
     * The bloom that blows the middle of the frame out. A flat whiteout lifts
     * the dark half of a photograph by almost nothing, so the wordmark could go
     * to a silhouette over a shadow and vanish. This puts the light where the
     * word is — which is where a photographer would aim it anyway — and takes
     * the darkest cell under the word up with it, so the inversion is earned.
     */
    let wordBlow = 0;
    const bloomWord = (a: number) => {
      const b = boxes.word;
      if (b.w < 2 || a < 0.01) return;
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const rx = b.w * 0.74;
      const ry = b.h * 2.1;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(cx, cy);
      ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(255,252,242,${a.toFixed(3)})`);
      g.addColorStop(0.55, `rgba(255,252,242,${(a * 0.82).toFixed(3)})`);
      g.addColorStop(1, "rgba(255,252,242,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // The meter takes the same ellipse, cell by cell.
      const cw = W / GX;
      const chh = H / GY;
      for (let gy = 0; gy < GY; gy++) {
        const py = (gy + 0.5) * chh - cy;
        for (let gx = 0; gx < GX; gx++) {
          const px = (gx + 0.5) * cw - cx;
          const r = Math.sqrt((px / rx) * (px / rx) + (py / ry) * (py / ry));
          if (r >= 1) continue;
          const fa = r <= 0.55 ? a - (a * 0.18 * r) / 0.55 : a * 0.82 * (1 - (r - 0.55) / 0.45);
          const k = (gy * GX + gx) * 3;
          for (let c = 0; c < 3; c++) {
            let v = simHi[k + c] + MAG_RGB[c] * fa;
            simHi[k + c] = v > 255 ? 255 : v;
            v = simLo[k + c] + MAG_RGB[c] * fa;
            simLo[k + c] = v > 255 ? 255 : v;
          }
        }
      }
    };

    /** Never show an empty room. */
    const firstFrame = () => {
      ctx.fillStyle = "#04060F";
      ctx.fillRect(0, 0, W, H);
      simReset();
      for (const b of bulbs) fire(b, 0.55);
    };

    const build = () => {
      const r = cvs.getBoundingClientRect();
      const doc = document.documentElement;
      W = Math.round(r.width) || doc.clientWidth;
      H = Math.round(r.height) || doc.clientHeight;
      if (W < 2 || H < 2) {
        built = false;
        return;
      }
      /**
       * Backing resolution. The heaviest thing on the page is this canvas: a
       * full-frame dim every frame and up to three full-frame photographs
       * composited over it. Measured on a laptop at 375x754, a dpr of 2 costs
       * 0.22 ms a frame against 0.14 ms at 1.5 — a third of the fill rate, on
       * the device least able to afford it. There is not a hard edge anywhere
       * in the picture to lose: it is dimmed photographs, gradients and grain.
       */
      const dpr = Math.min(window.devicePixelRatio || 1, W < 700 ? 1.5 : 2);
      cvs.width = Math.round(W * dpr);
      cvs.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      built = true;
      for (const b of bulbs) buildGrid(b);
      measureBoxes();
      firstFrame();
      staticDone = false;
    };

    const teardown: (() => void)[] = [];

    for (const b of bulbs) {
      const im = new Image();
      im.decoding = "async";
      const onLoad = () => {
        b.hot = bake(im);
        if (built) {
          buildGrid(b);
          fire(b, 0.5);
          staticDone = false;
        }
      };
      im.addEventListener("load", onLoad);
      im.src = b.src;
      if (im.complete && im.naturalWidth) onLoad();
      teardown.push(() => im.removeEventListener("load", onLoad));
    }

    build();

    let resizeTimer = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(build, 60);
    });
    ro.observe(cvs);
    teardown.push(() => {
      ro.disconnect();
      window.clearTimeout(resizeTimer);
    });

    // No point burning frames on a room nobody is standing in.
    const vis = new IntersectionObserver(
      (entries) => {
        visible = entries.some((e) => e.isIntersecting);
      },
      { threshold: 0 },
    );
    vis.observe(stage);
    teardown.push(() => vis.disconnect());

    /**
     * The dimmest the room gets anywhere under the wordmark once the other
     * three scrims have been laid over it. Cell by cell, because the darkest
     * patch of photograph and the deepest part of the caption's oval are not in
     * the same place.
     */
    const dimUnderWord = () => {
      const b = boxes.word;
      const cw = W / GX;
      const ch = H / GY;
      let x0 = Math.floor(b.x / cw);
      let x1 = Math.floor((b.x + b.w) / cw);
      let y0 = Math.floor(b.y / ch);
      let y1 = Math.floor((b.y + b.h) / ch);
      if (x0 < 0) x0 = 0;
      if (y0 < 0) y0 = 0;
      if (x1 > GX - 1) x1 = GX - 1;
      if (y1 > GY - 1) y1 = GY - 1;
      let best = 2;
      const out = [0, 0, 0];
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          const k = (cy * GX + cx) * 3;
          const v = veil((cx + 0.5) * cw, (cy + 0.5) * ch);
          const r = simLo[k] * (1 - v) + NIGHT_RGB[0] * v;
          const g = simLo[k + 1] * (1 - v) + NIGHT_RGB[1] * v;
          const bl = simLo[k + 2] * (1 - v) + NIGHT_RGB[2] * v;
          const l = lum(r, g, bl);
          if (l < best) {
            best = l;
            out[0] = r;
            out[1] = g;
            out[2] = bl;
          }
        }
      }
      return out;
    };

    /** Read the meter and set the scrims and the wordmark's polarity. */
    const expose = (dt: number) => {
      const wo = rig ? rig.wash() : 0;

      // The three small-type scrims first. None of them depends on the word.
      pushBurn(burnTRef.current, "t", solveBurn(peak(boxes.top), MAG_RGB, NEED_SMALL, wo), dt);
      pushBurn(burnMRef.current, "m", solveBurn(peak(boxes.cap), MAG_RGB, NEED_SMALL, wo), dt);
      pushBurn(burnBRef.current, "b", solveBurn(peak(boxes.bot), MAG_RGB, NEED_SMALL, wo), dt);

      // Then the wordmark, which picks whichever ink the room can carry. Night
      // against the dimmest thing under it — after those three have feathered
      // over it — is the signature, and it only gets to be the answer while it
      // is comfortably legible there.
      const pw = peak(boxes.word);
      const asNight = contrast(washed(NIGHT_RGB, wo), washed(dimUnderWord(), wo));
      const flip = blownNow ? asNight >= FLIP_OFF : asNight >= FLIP_ON;
      if (flip !== blownNow) {
        word.classList.toggle(styles.blown, flip);
        blownNow = flip;
      }
      // A hole in the light needs no scrim; magnesium over a mottled room does.
      pushBurn(burnWRef.current, "w", flip ? 0 : solveBurn(pw, MAG_RGB, NEED_DISPLAY, wo), dt);
    };

    const offTransport = clock.onTransport((playing) => {
      if (playing && built) {
        for (const b of bulbs) fire(b, 1.3, 0, 0, 1.02);
        whiteout(0.26);
        // Blown on the next frame, which is inside a sixtieth of a second.
        wordBlow = 1;
      }
    });
    teardown.push(offTransport);

    let lastMeasure = 0;

    const unsub = clock.subscribe((s) => {
      if (!visible) return;
      if (!built) build();
      if (!built) return;

      // Type can move under the light without the canvas resizing — a late
      // font, a rotated phone, a wrapped nav. Re-read the boxes now and then.
      if (s.now - lastMeasure > 900) {
        lastMeasure = s.now;
        measureBoxes();
      }

      if (s.reduced) {
        // Nothing is fired and nothing is faded: the three exposures painted at
        // build time simply stay on the wall — and the burns that keep the type
        // off them are solved once and left there too.
        if (!staticDone) {
          firstFrame();
          measureBoxes();
          // Straight to the answer: no attack-and-release, no motion.
          expose(10);
          expose(10);
          staticDone = true;
        }
        return;
      }

      // Zero at rest and it reaches zero smoothly, so nothing about the resting
      // room depends on the record having been played and stopped.
      const wantLive = s.playing ? 0.34 + 0.66 * s.heat : 0;
      live += (wantLive - live) * Math.min(1, s.dt * 9);
      if (live < 0.002) live = 0;

      // How far into the room the visitor has walked. The exposures are thrown
      // a little larger and a little higher as the hero goes by, so leaving it
      // is a move through the room rather than a scroll past a picture.
      const walk = rig ? Math.min(1, rig.scrollY() / Math.max(1, H)) : 0;
      const zoom = 1 + walk * 0.1;
      const rise = -walk * H * 0.05;

      // The room dims toward cyanotype, so an old exposure goes blue before it goes.
      const dimA = DIM_A + (DIM_A_LIVE - DIM_A) * live;
      ctx.fillStyle = `rgba(9,14,38,${dimA.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      simDim(dimA);

      if (s.stepped) {
        let lit = 0;
        for (const b of bulbs) {
          if (((s.step % b.cyc) + b.cyc) % b.cyc !== 0) continue;
          lit++;
          fire(
            b,
            0.85 + s.strength * 0.9 + live * 0.25,
            (Math.random() - 0.5) * W * 0.02,
            rise + (Math.random() - 0.5) * H * 0.02,
            zoom * (1 + Math.random() * 0.035),
          );
        }
        // An exposure the count did not ask for, on the record's own hard
        // attacks. It is the plainest difference between the two states: the
        // same three photographs, arriving oftener than six, seven or eleven.
        if (lit === 0 && live > 0.3 && s.strength > 0.74) {
          const b = bulbs[((s.step % bulbs.length) + bulbs.length) % bulbs.length];
          lit = 1;
          fire(
            b,
            0.5 + live * 0.4,
            (Math.random() - 0.5) * W * 0.03,
            rise + (Math.random() - 0.5) * H * 0.03,
            zoom * (1 + Math.random() * 0.05),
          );
        }
        if (lit > 1) {
          whiteout(0.13 * (lit - 1));
          wordBlow = Math.min(1, wordBlow + 0.85 * (lit - 1));
          // The banding a focal-plane shutter leaves when the flash is early.
          const band = 0.09 * (lit - 1);
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = `rgba(255,252,242,${band.toFixed(3)})`;
          ctx.fillRect(0, Math.random() * H, W, Math.max(2, H * 0.014));
          ctx.globalCompositeOperation = "source-over";
          // The band lands somewhere different every time, so the meter takes it
          // everywhere: whatever it crosses is already accounted for.
          simAddFlat(MAG_RGB[0], MAG_RGB[1], MAG_RGB[2], band);
        }
        // Six, seven and eleven all at once — every four hundred and sixty-two,
        // and the rarest thing on the page. With the record in the room and its
        // heat up, any two of them will do it: the burn stops being something
        // you might never see and becomes something the loud passages reach.
        // Never twice inside a couple of seconds, whatever the record does.
        const negate =
          lit > 2 || (live > 0.5 && lit > 1 && s.heat > 0.62 && s.now - lastNeg > 2200);
        if (negate) {
          lastNeg = s.now;
          ctx.globalCompositeOperation = "difference";
          ctx.fillStyle = "#FFFCF2";
          ctx.fillRect(0, 0, W, H);
          ctx.globalCompositeOperation = "source-over";
          simNegate();
        }
      }

      if (wordBlow > 0.02) {
        // Re-lit every frame while it lasts, because the room's own dim would
        // otherwise take a one-shot away in four frames. About half a second
        // all told — a flash, not a lamp — and comfortably longer than the page
        // wash, which lifts the inverted word's ink and has to clear first.
        bloomWord(wordBlow * 0.42);
        wordBlow *= Math.exp(-s.dt * 7.5);
      } else {
        wordBlow = 0;
      }

      // The record arriving, and every hard attack in it, floods the room blue.
      if (s.heat > 0.02) {
        const a = s.heat * 0.11;
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = `rgba(46,78,168,${a.toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = "source-over";
        simAddFlat(46, 78, 168, a);
      }

      expose(s.dt);
    });

    return () => {
      unsub();
      for (const fn of teardown) fn();
      word.classList.remove(styles.blown);
    };
  }, [clock, rig]);

  return (
    <section className={styles.stage} ref={stageRef}>
      <canvas className={styles.canvas} ref={cvsRef} aria-hidden="true" />
      <div className={styles.fog} aria-hidden="true" />

      {/* The burns. Opacity is solved from the light meter, and is nearly always
          zero — they are corners of the print given way, not a lid on the room. */}
      <div className={styles.burnT} ref={burnTRef} aria-hidden="true" />
      <div className={styles.burnB} ref={burnBRef} aria-hidden="true" />

      <div className={styles.ui}>
        <div className={styles.row} ref={topRef}>
          <div className={styles.lbl}>
            {BAND}
            <span className={styles.lblThin}>{TAGLINE}</span>
          </div>
          <a className={styles.ways} href="/">
            <span className={styles.waysArrow} aria-hidden="true" />
            Four ways
          </a>
        </div>

        <div className={styles.mid}>
          <div className={styles.wordWrap}>
            <div className={styles.burnW} ref={burnWRef} aria-hidden="true" />
            <h1 className={styles.word} ref={wordRef}>
              {BAND}
            </h1>
          </div>

          <div className={styles.capWrap} ref={capWrapRef}>
            <div className={styles.burnM} ref={burnMRef} aria-hidden="true" />
            <p className={styles.cap}>Three bulbs, none of them agree</p>
            <a className={styles.deeper} href="#record">
              Further into the room
            </a>
          </div>
        </div>

        <div className={`${styles.row} ${styles.bot}`} ref={botRef}>
          <PlayControl clock={clock} />
          <nav className={styles.nav} aria-label="Elsewhere">
            {LINKS.map((l) =>
              isPending(l) ? (
                <Unresolved key={l.label} label={l.label} />
              ) : (
                <a key={l.label} href={l.href}>
                  {l.label}
                </a>
              ),
            )}
          </nav>
        </div>
      </div>
    </section>
  );
}
