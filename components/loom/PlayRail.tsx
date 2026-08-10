"use client";

/**
 * The transport.
 *
 * It is still a band — a strip pinned to the foot of the screen, cut into
 * cells, counting on the clock's own idle timebase before anything has been
 * pressed. It is never what starts the motion. Position is still shown the way
 * the loom would show it and no other way: there is no clock face here and no
 * figures.
 *
 *   the warp taken up   an accent thread drawn along the head of the band,
 *   the cells filled    every cell the record has passed stands open, so the
 *                       photograph behind the rail burns through from the left,
 *   the shuttle         one thread crossing the whole band at the exact place
 *                       the needle has reached.
 *
 * But being made of counting cells is precisely why nobody could find it: at a
 * glance it was one more band of loom. So the left third of it is now a filled
 * block of the accent colour with a triangle and the word PLAY in it — the only
 * solid area of accent anywhere below the hero, and the only thing on the page
 * shaped like a button. The band rises into place a beat after the page settles
 * and knocks twice, so it is seen arriving, and then it is quiet for the rest of
 * the session.
 *
 * The block does not change colour when the record starts, only its glyph and
 * its word: the sustained playing state is carried by the band beside it, which
 * goes from a warm cell with an accent edge to solid accent, with the picture
 * up behind it. Pause has to stay as findable as play.
 *
 * The whole band is the seek control. Click or drag anywhere along it; or tab
 * to it and use the arrow keys, Page Up and Page Down, Home and End. It is a
 * real `slider`, and it reports where it is in minutes and seconds to a screen
 * reader, which is the one place a position in figures belongs.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { PHOTOS } from "@/lib/content";
import { DURATION } from "@/lib/song";
import { useTransport } from "@/lib/useClock";
import { useLoomClock } from "./ClockContext";
import { makeLive, unit } from "./live";
import { useNarrow } from "./useNarrow";
import css from "@/app/loom/loom.module.css";

const TRAIL = ["lit", "t1", "t2", "t3"] as const;

/** How far the arrow keys, and the page keys, move through the record. */
const NUDGE = 5;
const STRIDE = 20;

/** Minutes and seconds, in words, for the screen reader and nothing else. */
function spoken(t: number): string {
  const total = Math.max(0, Math.round(t));
  const m = Math.floor(total / 60);
  const s = total % 60;
  const mm = m === 1 ? "1 minute" : `${m} minutes`;
  const ss = s === 1 ? "1 second" : `${s} seconds`;
  return m > 0 ? `${mm} ${ss}` : ss;
}

const WHOLE = spoken(DURATION);

/** A triangle, and there is no substitute for a triangle. */
function PlayGlyph() {
  return (
    <svg viewBox="0 0 13 15" aria-hidden focusable="false">
      <polygon points="0.5,0 13,7.5 0.5,15" />
    </svg>
  );
}

function PauseGlyph() {
  return (
    <svg viewBox="0 0 13 15" aria-hidden focusable="false">
      <rect x="0.5" y="0" width="4.5" height="15" />
      <rect x="8" y="0" width="4.5" height="15" />
    </svg>
  );
}

export default function PlayRail() {
  const clock = useLoomClock();
  const playing = useTransport(clock);
  const narrow = useNarrow(640);

  const track = useRef<HTMLDivElement>(null);
  const cellsRef = useRef<HTMLSpanElement>(null);
  const taken = useRef<HTMLSpanElement>(null);
  const needle = useRef<HTMLSpanElement>(null);

  /** Track width, cached on resize; never read inside a frame. */
  const width = useRef(0);
  /** The track's box, cached at the start of a drag. */
  const box = useRef<DOMRect | null>(null);
  const dragging = useRef(false);

  /*
   * Fewer cells on a phone. Twelve across 250-odd pixels is a cell you can see;
   * the fifteen it used to be were 17px wide and read as texture.
   */
  const n = narrow ? 12 : 30;
  const cells = useMemo(() => new Array<null>(n).fill(null), [n]);

  /* ------------------------------------------------------------- the count */

  useEffect(() => {
    const host = cellsRef.current;
    const bar = taken.current;
    const pin = needle.current;
    const slider = track.current;
    if (!host || !bar || !pin || !slider) return;

    const kids = Array.from(host.children) as HTMLElement[];
    if (kids.length === 0) return;

    const trail = TRAIL.map((t) => css[t]);
    const base = `${css.cell} ${css.railCell}`;
    const shown = kids.map(() => "");
    const live = makeLive();

    let lastPos = -1;
    let lastLead = -1;
    let lastFill = -2;
    let lastDepth = -1;
    let lastSaid = -1;

    const measure = () => {
      width.current = slider.offsetWidth;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(slider);

    const unsub = clock.subscribe((s) => {
      const audio = clock.element();
      // The clock zeroes `time` the moment the record stops, because the page's
      // own count carries on from where it was. The rail is the one thing that
      // has to remember the needle, so when the record is not running it reads
      // the element directly — which is also what makes a seek while paused
      // visible.
      const t = s.playing ? s.time : audio ? audio.currentTime : 0;
      const pos = DURATION > 0 ? unit(t / DURATION) : 0;

      const q = Math.round(pos * 2000) / 2000;
      if (q !== lastPos) {
        lastPos = q;
        bar.style.transform = `scaleX(${q})`;
        pin.style.transform = `translate3d(${(q * width.current).toFixed(1)}px,0,0)`;
        const said = Math.round(t);
        if (said !== lastSaid) {
          lastSaid = said;
          slider.setAttribute("aria-valuenow", String(said));
          slider.setAttribute("aria-valuetext", `${spoken(t)} of ${WHOLE}`);
        }
      }

      const l = live(s);
      const depth = 2 + Math.round(l * 2);
      const lead = ((Math.floor(s.pulse) % n) + n) % n;
      const fill = Math.floor(pos * n);
      if (lead === lastLead && fill === lastFill && depth === lastDepth) return;
      lastLead = lead;
      lastFill = fill;
      lastDepth = depth;

      for (let k = 0; k < n; k++) {
        let cls = base;
        if (k < fill) cls += ` ${css.took}`;
        else if (k === fill && pos > 0) cls += ` ${css.taking}`;
        const j = ((lead - k) % n + n) % n;
        if (j < depth) cls += ` ${trail[j]}`;
        if (cls !== shown[k]) {
          shown[k] = cls;
          kids[k].className = cls;
        }
      }
    });

    return () => {
      unsub();
      ro.disconnect();
    };
  }, [clock, n]);

  /* -------------------------------------------------------------- the seek */

  const at = useCallback(
    (clientX: number) => {
      const r = box.current;
      if (!r || r.width <= 0) return;
      clock.seek(unit((clientX - r.left) / r.width) * DURATION);
    },
    [clock],
  );

  const onPointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      const el = track.current;
      if (!el || e.button !== 0) return;
      // Also what stops a drag along the rail from scrolling the page, on top
      // of touch-action: none in the stylesheet.
      e.preventDefault();
      box.current = el.getBoundingClientRect();
      dragging.current = true;
      el.setPointerCapture(e.pointerId);
      el.focus();
      at(e.clientX);
    },
    [at],
  );

  const onPointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (dragging.current) at(e.clientX);
    },
    [at],
  );

  const onPointerUp = useCallback((e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    try {
      track.current?.releasePointerCapture(e.pointerId);
    } catch {
      /* the pointer was already gone */
    }
  }, []);

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      const audio = clock.element();
      const t = audio ? audio.currentTime : 0;
      const to = (v: number) => {
        e.preventDefault();
        clock.seek(Math.max(0, Math.min(DURATION - 0.05, v)));
      };
      switch (e.key) {
        case "ArrowRight":
        case "ArrowUp":
          return to(t + NUDGE);
        case "ArrowLeft":
        case "ArrowDown":
          return to(t - NUDGE);
        case "PageUp":
          return to(t + STRIDE);
        case "PageDown":
          return to(t - STRIDE);
        case "Home":
          return to(0);
        case "End":
          return to(DURATION);
        default:
      }
    },
    [clock],
  );

  return (
    <div
      className={`${css.rail}${playing ? ` ${css.railOn}` : ""}`}
      role="group"
      aria-label="The record"
    >
      <span
        className={`${css.photo} ${css.railPhoto}`}
        style={{ backgroundImage: `url(${PHOTOS.groupSuits.src})` }}
        aria-hidden
      />

      <div className={css.railGrid}>
        <button
          type="button"
          className={css.railPlay}
          onClick={() => clock.toggle()}
          aria-pressed={playing}
          aria-label={playing ? "Pause the record" : "Play the record"}
        >
          <span className={css.railFace}>
            <span className={css.railGlyph}>
              {playing ? <PauseGlyph /> : <PlayGlyph />}
            </span>
            {playing ? "PAUSE" : "PLAY"}
          </span>
          {/* the word stays at every width now; the phone is where it was most
              needed and it was the phone that used to lose it */}
          <span className={css.railWord}>THE RECORD</span>
        </button>

        <div
          ref={track}
          className={css.railTrack}
          role="slider"
          tabIndex={0}
          aria-label="Position in the record"
          aria-valuemin={0}
          aria-valuemax={Math.round(DURATION)}
          aria-valuenow={0}
          aria-valuetext={`${spoken(0)} of ${WHOLE}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
        >
          <span
            ref={cellsRef}
            className={`${css.cells} ${css.railCells}`}
            style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
            aria-hidden
          >
            {cells.map((_, i) => (
              <span key={i} className={`${css.cell} ${css.railCell}`} />
            ))}
          </span>
          <span ref={taken} className={css.railTaken} aria-hidden />
          <span ref={needle} className={css.railNeedle} aria-hidden />
        </div>
      </div>
    </div>
  );
}
