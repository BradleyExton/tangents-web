"use client";

/**
 * The hero. One band per section of the record, each cut into that section's
 * own number of cells, all counting at once over a single photograph. The
 * cells the count has just passed are open; the rest are hairlines. Where two
 * neighbouring counts land level, a thread ties them.
 *
 * It runs on the clock's idle timebase the instant it mounts. The record only
 * changes what it is counting, never whether it is counting.
 *
 * Two things are laid over that, and both are amplitudes rather than switches.
 *
 * `live` — the record is on. The trail behind every count runs deeper, the
 * hairlines and the ties come up, and more of the photograph is let through.
 * At rest all of it is still happening, just less far.
 *
 * `p` — the visitor is scrolling through the hero's pinned travel, and the
 * loom is taken apart and re-made under them:
 *
 *   1. it **shears** — each band slides sideways against the one above, so the
 *      eight counts that were stacked in a column rack over into a diagonal.
 *      Each band wraps round on itself, because a warp has no end.
 *   2. it **re-cuts** — every band cross-fades from its own section's number of
 *      cells to a different section's, so the whole weave is visibly re-split
 *      into a coarser or finer count while you watch it.
 *   3. the warp is **taken up** — the bands stop being equal. The top ones
 *      swell and the bottom ones wind away to hairlines, and the photograph
 *      comes up through what is left.
 *
 * It is all arithmetic on one scalar inside the canvas draw: no layout is read,
 * nothing outside the canvas moves, and the whole set piece costs the same as
 * the frame that was already being painted.
 */

import { useEffect, useRef } from "react";
import { SECTIONS } from "@/lib/song";
import { useLoomClock } from "./ClockContext";
import { makeLive, ramp } from "./live";
import { useLoomScroll } from "./ScrollContext";
import css from "@/app/loom/loom.module.css";

/** How far behind the count each cell of the trail stands open. */
const TRAIL = [1, 0.34, 0.14, 0.06, 0.028, 0.014];

interface Cover {
  x: number;
  y: number;
  w: number;
  h: number;
}

function fit(iw: number, ih: number, w: number, h: number): Cover {
  const s = Math.max(w / iw, h / ih);
  const cw = w / s;
  const ch = h / s;
  return { x: (iw - cw) / 2, y: (ih - ch) / 2, w: cw, h: ch };
}

/**
 * The canvas cannot inherit a colour, so it asks for one.
 *
 * Four values and one filter, read out of the same custom properties the rest
 * of the page is drawn from, once per build. This is the whole of what makes
 * the weave a colourway rather than a hard-coded indigo — there is no branch in
 * here on which palette is in force, and there must not be one.
 */
interface Palette {
  ground: string;
  warp: string;
  accent: string;
  chalk: string;
  filter: string;
}

const FALLBACK: Palette = {
  ground: "#14151D",
  warp: "51,69,110",
  accent: "232,185,60",
  chalk: "223,218,207",
  filter: "grayscale(1) contrast(1.32) brightness(0.82)",
};

function readPalette(el: Element): Palette {
  const cs = getComputedStyle(el);
  const get = (k: string, fb: string) => cs.getPropertyValue(k).trim() || fb;
  return {
    ground: get("--ink", FALLBACK.ground),
    warp: get("--warp-rgb", FALLBACK.warp),
    accent: get("--sulphur-rgb", FALLBACK.accent),
    chalk: get("--chalk-rgb", FALLBACK.chalk),
    filter: get("--photo-filter", FALLBACK.filter),
  };
}

export default function Weave({ photo, alt }: { photo: string; alt: string }) {
  const clock = useLoomClock();
  const scroll = useLoomScroll();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let W = 0;
    let H = 0;
    let built = false;
    let hot: HTMLCanvasElement | null = null;
    let cover: Cover | null = null;
    let debounce = 0;
    let pal = readPalette(canvas);

    const img = new Image();

    /*
     * The print pass is baked once; a frame is drawImage calls and nothing else.
     *
     * The filter is the colourway's, not the canvas's: on the dark page it is a
     * hard, dark print that comes out of the ground, and on paper it is a
     * flattened one whose blacks sit at a warm mid-grey, because a full-contrast
     * flash negative dropped onto bone is a hole rather than a photograph.
     */
    const bake = (): HTMLCanvasElement | null => {
      if (!img.naturalWidth) return null;
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const g = c.getContext("2d");
      if (!g) return null;
      g.filter = pal.filter;
      g.drawImage(img, 0, 0);
      g.filter = "none";
      return c;
    };

    /**
     * One band, cut into `g` cells, drawn at horizontal origin `ox` with
     * weight `a`. Called twice while the band is sheared — once for each side
     * of the wrap — and twice again while it is being re-cut, once for the cut
     * it is leaving and once for the cut it is arriving at.
     */
    const cutPass = (
      g: number,
      idx: number,
      a: number,
      ox: number,
      yTop: number,
      bh: number,
      here: boolean,
      heat: number,
      live: number,
      depth: number,
      /** How far the warp has been taken up; the grid is drawn harder for it. */
      take: number,
    ) => {
      if (a < 0.04 || bh < 1.5) return;
      const w = W / g;

      ctx.globalAlpha = a;

      // the closed cells: hairlines, so the count stays legible at rest — and
      // so that the loom still reads as a loom once the photograph is up
      ctx.strokeStyle = `rgba(${pal.warp},${(
        0.5 +
        (here ? 0.2 : 0) +
        heat * 0.35 +
        live * 0.28 +
        take * 0.4
      ).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = 0; k <= g; k++) {
        const x = Math.round(k * w + ox) + 0.5;
        if (x < -1 || x > W + 1) continue;
        ctx.moveTo(x, yTop + 1);
        ctx.lineTo(x, yTop + bh - 1);
      }
      ctx.moveTo(0, Math.round(yTop) + 0.5);
      ctx.lineTo(W, Math.round(yTop) + 0.5);
      ctx.stroke();

      // the open cells: a window onto the picture, fading behind the count
      const d = Math.max(1, Math.min(depth, TRAIL.length, g));
      for (let j = d - 1; j >= 0; j--) {
        const t = TRAIL[j] * (0.85 + heat * 0.15 + live * 0.4) * a;
        if (t < 0.02) continue;
        const ci = ((idx - j) % g + g) % g;
        const x = ci * w + ox;
        if (x + w < 0 || x > W) continue;
        if (hot && cover) {
          const sx = cover.x + (Math.max(0, Math.min(W - w, x)) / W) * cover.w;
          ctx.globalAlpha = Math.min(1, t);
          ctx.drawImage(
            hot,
            sx,
            cover.y + (yTop / H) * cover.h,
            (w / W) * cover.w,
            (bh / H) * cover.h,
            x,
            yTop,
            w,
            bh,
          );
        }
        ctx.globalAlpha = a;
        if (j === 0 && ci === 0) {
          // the band's own downbeat
          ctx.fillStyle = `rgba(${pal.accent},${(0.3 + heat * 0.45 + live * 0.2).toFixed(3)})`;
          ctx.fillRect(x, yTop, w, bh);
          ctx.strokeStyle = `rgb(${pal.accent})`;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 0.75, yTop + 0.75, w - 1.5, bh - 1.5);
        } else if (j === 0) {
          ctx.strokeStyle = `rgba(${pal.chalk},${(0.85 + live * 0.15).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, yTop + 0.5, w - 1, bh - 1);
        }
      }

      ctx.globalAlpha = 1;
    };

    const draw = (
      pulse: number,
      heat: number,
      section: number,
      live: number,
      p: number,
    ) => {
      if (!built) return;
      const nb = SECTIONS.length;

      const shear = ramp(p, 0.02, 0.52);
      const recut = ramp(p, 0.3, 0.84);
      const take = ramp(p, 0.46, 1);

      ctx.fillStyle = pal.ground;
      ctx.fillRect(0, 0, W, H);

      if (hot && cover) {
        ctx.globalAlpha = Math.min(
          0.6,
          0.085 + heat * 0.24 + live * 0.11 + take * 0.19,
        );
        ctx.drawImage(hot, cover.x, cover.y, cover.w, cover.h, 0, 0, W, H);
        ctx.globalAlpha = 1;
      }

      // ---- the take-up: the warp winds onto the top and the bottom thins out
      const tops: number[] = [];
      const heights: number[] = [];
      const weight: number[] = [];
      let sum = 0;
      for (let b = 0; b < nb; b++) {
        const f = nb > 1 ? b / (nb - 1) : 0;
        const w = Math.max(0.14, 1 + take * (1.5 - 2.6 * f));
        weight.push(w);
        sum += w;
      }
      let acc = 0;
      for (let b = 0; b < nb; b++) {
        const h = (H * weight[b]) / sum;
        tops.push(acc);
        heights.push(h);
        acc += h;
      }

      // While the loom is coming apart the trail is pulled in, so the number of
      // patches of photograph on screen never climbs during the set piece.
      const pull = 1 - 0.55 * Math.max(shear, recut);

      const lead: number[] = [];
      const mid = (nb - 1) / 2;
      const step = Math.floor(pulse);

      for (let b = 0; b < nb; b++) {
        const yTop = tops[b];
        const bh = heights[b];
        const here = b === section;
        const off = shear * (b - mid) * W * 0.15;

        if (here) {
          ctx.fillStyle = `rgba(${pal.warp},${(
            0.14 +
            heat * 0.16 +
            live * 0.14
          ).toFixed(3)})`;
          ctx.fillRect(0, yTop, W, bh);
        }

        const g0 = SECTIONS[b].g;
        const g1 = SECTIONS[(b + 3) % nb].g;
        const i0 = ((step % g0) + g0) % g0;
        const i1 = ((step % g1) + g1) % g1;
        const x0 = ((i0 + 0.5) / g0) * W;
        const x1 = ((i1 + 0.5) / g1) * W;
        const lx = x0 + (x1 - x0) * recut + off;
        lead.push(((lx % W) + W) % W);

        const base = Math.max(1, Math.min(TRAIL.length, Math.floor(g0 / 3)));
        const depth = Math.max(1, Math.round(base * (1 + live * 0.75) * pull));

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, yTop, W, bh);
        ctx.clip();

        // a warp has no end: the sheared band wraps round onto itself
        const wrapped = Math.abs(off) > 0.5;
        const shells = wrapped ? [off, off > 0 ? off - W : off + W] : [off];
        for (const ox of shells) {
          if (recut < 0.96) {
            cutPass(g0, i0, 1 - recut, ox, yTop, bh, here, heat, live, depth, take);
          }
          if (recut > 0.04) {
            const d1 = Math.max(1, Math.round(Math.max(1, Math.floor(g1 / 3)) * pull));
            cutPass(g1, i1, recut, ox, yTop, bh, here, heat, live, d1, take);
          }
        }
        ctx.restore();
      }

      // where two neighbouring counts happen to land together, tie them
      ctx.strokeStyle = `rgba(${pal.accent},${(0.5 + heat * 0.45).toFixed(3)})`;
      ctx.lineWidth = 1.5 + live;
      const grip = 0.5 + live * 0.5;
      for (let b = 0; b < nb - 1; b++) {
        const tol =
          Math.min(W / SECTIONS[b].g, W / SECTIONS[b + 1].g) * grip;
        if (Math.abs(lead[b] - lead[b + 1]) < tol) {
          ctx.beginPath();
          ctx.moveTo(lead[b], tops[b] + heights[b] / 2);
          ctx.lineTo(lead[b + 1], tops[b + 1] + heights[b + 1] / 2);
          ctx.stroke();
        }
      }
    };

    const live = makeLive();

    const build = () => {
      pal = readPalette(canvas);
      const r = canvas.getBoundingClientRect();
      W = Math.round(r.width) || 0;
      H = Math.round(r.height) || 0;
      if (W < 2 || H < 2) {
        built = false;
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!hot) hot = bake();
      cover = hot ? fit(hot.width, hot.height, W, H) : null;
      built = true;
      const s = clock.state;
      draw(s.pulse, s.heat, s.section, s.playing ? 1 : 0, s.reduced ? 0 : scroll.pin());
    };

    const onLoad = () => {
      hot = bake();
      built = false;
      build();
    };
    img.addEventListener("load", onLoad);
    img.src = photo;
    if (img.complete && img.naturalWidth) onLoad();

    build();

    const ro = new ResizeObserver(() => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(build, 60);
    });
    ro.observe(canvas);

    const unsub = clock.subscribe((s) => {
      if (!built) build();
      if (built) {
        draw(s.pulse, s.heat, s.section, live(s), s.reduced ? 0 : scroll.pin());
      }
    });

    return () => {
      unsub();
      ro.disconnect();
      window.clearTimeout(debounce);
      img.removeEventListener("load", onLoad);
      hot = null;
      built = false;
    };
  }, [clock, scroll, photo]);

  return (
    <div className={css.weaveWrap}>
      <canvas ref={ref} role="img" aria-label={alt} />
      <div className={css.grain} aria-hidden />
    </div>
  );
}
