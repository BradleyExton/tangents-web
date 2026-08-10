"use client";

/**
 * Several bands hung over one photograph, with the weft: where two
 * neighbouring counts happen to land level with one another, a thread is
 * drawn between them. It is the hero's own device, kept for the whole page —
 * the bands drift because they are cut into different numbers of cells, and
 * every so often they agree.
 *
 * A stack is either `flush` — edge to edge, which is the hero — or padded,
 * which is everything below it. The padding is the only reason the page has
 * margins; the bands inside it are still bands.
 *
 * Cell centres are measured out of the DOM on resize rather than assumed to be
 * evenly spaced, so a band whose title cell is six times the width of its
 * counting cells is still tied in the right place.
 */

import {
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useLoomClock } from "./ClockContext";
import { makeLive } from "./live";
import { leadIndex } from "./paint";
import css from "@/app/loom/loom.module.css";

export interface BandStackProps {
  children: ReactNode;
  /** Background photograph, seen only through the open cells. */
  photo?: string;
  /**
   * One entry per band, in order: how many cells that band is cut into, or
   * null for a band that should not be tied to its neighbours.
   */
  ties?: readonly (number | null)[];
  tieRates?: readonly number[];
  /** Edge to edge, no margins. The hero only. */
  flush?: boolean;
  id?: string;
  className?: string;
}

/** Offset of `el` from `host`, walking the offsetParent chain. */
function offsetIn(el: HTMLElement, host: HTMLElement): { x: number; y: number } {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== host) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y };
}

export default function BandStack({
  children,
  photo,
  ties,
  tieRates,
  flush = false,
  id,
  className,
}: BandStackProps) {
  const clock = useLoomClock();
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);

  const lineCount = ties ? Math.max(0, ties.length - 1) : 0;

  useEffect(() => {
    if (!ties || lineCount === 0) return;
    const host = wrap.current;
    const sheet = svg.current;
    if (!host || !sheet) return;

    const lines = Array.from(sheet.querySelectorAll("line"));
    /** Vertical centre of each band, as a percentage of the stack. */
    let ys: number[] = [];
    /** Horizontal centre of every cell of every band, same units. */
    let xs: number[][] = [];

    const measure = () => {
      const bands = Array.from(host.querySelectorAll<HTMLElement>("[data-band]"));
      const h = host.offsetHeight || 1;
      const w = host.offsetWidth || 1;
      ys = bands.map((el) => ((offsetIn(el, host).y + el.offsetHeight / 2) / h) * 100);
      xs = bands.map((el) => {
        const cells = el.querySelector<HTMLElement>("[data-cells]");
        if (!cells) return [];
        const left = offsetIn(cells, host).x;
        return Array.from(cells.children).map((c) => {
          const e = c as HTMLElement;
          return ((left + e.offsetLeft + e.offsetWidth / 2) / w) * 100;
        });
      });
    };

    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(host);

    const shown = new Array<boolean>(lineCount).fill(false);
    const lastX = new Array<number>(lineCount).fill(-1);

    /** Where band `r` is counting, in percent across the stack, and how wide its cells are. */
    const at = (r: number, pulse: number, fallback: number | null) => {
      const row = xs[r];
      const count = row && row.length > 0 ? row.length : fallback ?? 0;
      if (count <= 0) return null;
      const i = leadIndex(pulse, count, tieRates?.[r] ?? 1);
      const x = row && row.length > 0 ? row[i] : ((i + 0.5) / count) * 100;
      return { x, span: 100 / count };
    };

    // How readily two neighbouring counts are held to have landed together.
    // Wider while the record is on, so the stack ties itself far more often —
    // one of the things that makes the page look worked harder rather than
    // merely brighter.
    const live = makeLive();

    const unsub = clock.subscribe((s) => {
      const grip = 0.55 + live(s) * 0.75;
      for (let r = 0; r < lineCount; r++) {
        const line = lines[r];
        if (!line) continue;
        const a = ties[r] === null ? null : at(r, s.pulse, ties[r]);
        const c = ties[r + 1] === null ? null : at(r + 1, s.pulse, ties[r + 1]);
        if (!a || !c || ys.length <= r + 1) {
          if (shown[r]) {
            line.setAttribute("opacity", "0");
            shown[r] = false;
          }
          continue;
        }
        const tol = Math.min(a.span, c.span) * grip;
        const on = Math.abs(a.x - c.x) < tol;
        if (on) {
          const packed = Math.round(a.x * 100) * 10000 + Math.round(c.x * 100);
          if (packed !== lastX[r]) {
            lastX[r] = packed;
            line.setAttribute("x1", a.x.toFixed(3));
            line.setAttribute("y1", ys[r].toFixed(3));
            line.setAttribute("x2", c.x.toFixed(3));
            line.setAttribute("y2", ys[r + 1].toFixed(3));
          }
        }
        if (on !== shown[r]) {
          line.setAttribute("opacity", on ? "1" : "0");
          shown[r] = on;
        }
      }
    });

    return () => {
      unsub();
      ro.disconnect();
    };
  }, [clock, ties, tieRates, lineCount]);

  return (
    <section
      id={id}
      /* Padded stacks are the ones the page throws the weft across as they
         arrive. The hero's own stacks are flush and are never marked. */
      data-stack={flush ? undefined : ""}
      className={[css.stack, flush ? css.flush : css.padded, className ?? ""]
        .filter(Boolean)
        .join(" ")}
    >
      {photo ? (
        <div
          className={css.photo}
          style={{ backgroundImage: `url(${photo})` } as CSSProperties}
          aria-hidden
        />
      ) : null}
      <div className={css.inner} ref={wrap}>
        {children}
        {lineCount > 0 ? (
          <svg
            ref={svg}
            className={css.weft}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden
          >
            {Array.from({ length: lineCount }, (_, i) => (
              <line
                key={i}
                x1="0"
                y1="0"
                x2="0"
                y2="0"
                opacity="0"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
        ) : null}
      </div>
    </section>
  );
}
