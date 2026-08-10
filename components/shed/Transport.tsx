"use client";

/**
 * The chase.
 *
 * A long shallow slot cut along the foot of the wall, and it stays there the
 * whole way down the page. It is not a widget parked on top of the site: the
 * slot is a hole in the same plaster as every other hole, filled with the same
 * photograph at the same registration, so the room you can see through it lines
 * up with the room you can see through the name and through the tour windows.
 *
 * How far through the record you are is how much of the chase has been broken
 * through. There is no clock on it and there never will be — position is the
 * plaster giving way from the left, and the chisel is the bright edge where it
 * is giving way. Where the wall has not been broken yet, you are looking at the
 * wall.
 *
 * At rest the chase is nearly shut: a narrow slit with a chisel working its way
 * along it, looking for the place to start. When the record arrives the slit
 * opens to its full height and the chisel takes off. Stop the record and the
 * chase closes back to a slit, but the chisel stays where you left it, because
 * that is where the record is.
 *
 * Dragging or clicking anywhere along it moves through the record. So do the
 * arrow keys, Page Up and Page Down, Home and End. It carries the ARIA of a
 * slider, and the one place a spoken time is allowed to exist is
 * `aria-valuetext`, where nobody has to look at it.
 */

import { useCallback, useEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent, KeyboardEvent as ReactKeyboardEvent } from "react";
import { DURATION } from "@/lib/song";
import type { Clock } from "@/lib/useClock";
import PlayControl from "./PlayControl";
import styles from "./shed.module.css";
import { useCut, useWall } from "./useWall";

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Seconds an arrow key moves, and seconds a page key moves. */
const NUDGE = 5;
const STRIDE = 20;

/** How much of the chase is plaster, top and bottom, shut and open. */
const SHUT = 0.34;
const OPEN = 0.055;

/** How fast the chase opens and closes when the record comes and goes. */
const OPEN_RATE = 2.6;

/** Pulses the chisel takes to walk the chase and come back, at rest. */
const ROVE = 208;
/** How much of the chase the resting window shows. */
const ROVE_W = 0.1;
/** The chase is never quite shut: there is always this much of a nick. */
const NICK = 0.012;

/** Spoken, never printed. m and s, in words, for a screen reader. */
function spoken(t: number): string {
  const s = Math.max(0, Math.round(t));
  const m = Math.floor(s / 60);
  const r = s % 60;
  const mm = m === 1 ? "1 minute" : `${m} minutes`;
  const ss = r === 1 ? "1 second" : `${r} seconds`;
  return m > 0 ? `${mm} ${ss}` : ss;
}

export default function Transport({ clock }: { clock: Clock }) {
  const wall = useWall();

  const slotRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  // The chase drifts upward off true registration: it sits at the very bottom
  // of the screen, where the room behind it has run out of downward room.
  const cutRef = useCut<HTMLDivElement>(48, -0.22, 0, true, "the chase");
  // A hairline of the room along the whole length, so an unplayed chase reads
  // as a slot scored right across the wall rather than an empty box waiting to
  // be filled. Same count and same amplitude as the chase itself, so the two
  // are one continuous picture where they meet.
  const seamRef = useCut<HTMLDivElement>(48, -0.22, 0, true, "the chase seam");

  /** 0 shut, 1 open. Eased, so the record arriving is a move and not a jump. */
  const openRef = useRef(0);
  /** Where the chisel was left when the record stopped. -1 for nowhere. */
  const markRef = useRef(-1);
  /** Where a finger is, while one is down. -1 for none. */
  const dragRef = useRef(-1);
  /**
   * The last position asked for, and when. An audio element does not report
   * the new `currentTime` immediately after a seek, so three quick taps on
   * Page Up would all read the same starting point and land one stride along
   * instead of three. Keys count from the last thing asked for, not from what
   * the element has got round to admitting.
   */
  const askedRef = useRef({ t: 0, at: -1e9 });

  const widthRef = useRef(0);
  const lastClip = useRef("");
  const lastHead = useRef(-1);
  const lastOpen = useRef(-1);
  const lastSaid = useRef(-1);

  // The chisel is placed in px along the slot, so the slot's width has to be
  // re-read whenever the page is re-measured.
  useEffect(
    () =>
      wall.onLayout(() => {
        const el = slotRef.current;
        if (el) widthRef.current = el.clientWidth;
      }),
    [wall],
  );

  const commit = useCallback(
    (f: number) => {
      const v = clamp01(f);
      clock.seek(v * DURATION);
      askedRef.current = { t: v * DURATION, at: performance.now() };
      if (!clock.state.playing) markRef.current = v;
    },
    [clock],
  );

  /** Where the next key press counts from. */
  const here = useCallback(() => {
    const asked = askedRef.current;
    if (performance.now() - asked.at < 600) return asked.t;
    const a = clock.element();
    return a ? a.currentTime : Math.max(0, markRef.current) * DURATION;
  }, [clock]);

  // Stopping leaves the chisel where the record got to, rather than sending it
  // back to the start or setting it roving again from nowhere.
  useEffect(
    () =>
      clock.onTransport((playing) => {
        if (playing) return;
        const a = clock.element();
        const t = a ? a.currentTime : 0;
        markRef.current = t > 0.75 && DURATION > 0 ? clamp01(t / DURATION) : -1;
      }),
    [clock],
  );

  useEffect(
    () =>
      clock.subscribe((s) => {
        const slot = slotRef.current;
        const cut = cutRef.current;
        const head = headRef.current;
        if (!slot || !cut || !head) return;

        // Under reduced motion the chase is simply open, and the chisel alone
        // says where the record is. Nothing walks and nothing breathes.
        const still = s.reduced;
        if (still) {
          openRef.current = 1;
        } else {
          const want = s.playing ? 1 : 0;
          const o = openRef.current;
          const k = 1 - Math.exp(-s.dt * OPEN_RATE);
          const next = o + (want - o) * k;
          openRef.current = Math.abs(want - next) < 0.001 ? want : next;
        }
        const open = openRef.current;

        const drag = dragRef.current;
        const played =
          drag >= 0 ? drag : s.playing ? s.progress : Math.max(0, markRef.current);

        let l: number;
        let r: number;
        // Where the chisel goes. Normally the right-hand edge of what has been
        // broken open; under reduced motion the chase is simply open all the
        // way along, so the chisel is the only thing saying where the record is.
        let headAt: number;
        if (still) {
          l = 0;
          r = 1;
          headAt = played;
        } else {
          // At rest: a short window that walks the chase and walks back, unless
          // the record has been left somewhere, in which case it waits there.
          const p = mod(s.pulse, ROVE) / ROVE;
          const tri = 1 - Math.abs(2 * p - 1);
          const centre = markRef.current >= 0 ? markRef.current : tri;
          const rl = clamp01(centre) * (1 - ROVE_W);
          l = rl * (1 - open);
          r = (rl + ROVE_W) * (1 - open) + played * open;
          if (r < l + NICK) r = l + NICK;
          if (r > 1) r = 1;
          headAt = r;
        }

        // How far the plaster is off the aperture, top and bottom. The record
        // pushes it back; each attack knocks a little more off.
        const knock = s.heat * 0.028 * (0.35 + 0.65 * open);
        const v = still ? OPEN : Math.max(0.02, SHUT + (OPEN - SHUT) * open - knock);

        const clip =
          `inset(${(v * 100).toFixed(1)}% ${((1 - r) * 100).toFixed(2)}%` +
          ` ${(v * 100).toFixed(1)}% ${(l * 100).toFixed(2)}%)`;
        if (clip !== lastClip.current) {
          lastClip.current = clip;
          cut.style.clipPath = clip;
        }

        const w = widthRef.current || slot.clientWidth;
        const hx = headAt * w;
        if (Math.abs(hx - lastHead.current) > 0.4) {
          lastHead.current = hx;
          head.style.transform = `translate3d(${hx.toFixed(1)}px,0,0)`;
        }

        if (Math.abs(open - lastOpen.current) > 0.01) {
          lastOpen.current = open;
          slot.style.setProperty("--open", open.toFixed(3));
        }

        // Once a second at most, and only ever to the accessibility tree.
        const cur =
          drag >= 0 ? drag * DURATION : s.playing ? s.time : Math.max(0, markRef.current) * DURATION;
        const secs = Math.round(cur);
        if (secs !== lastSaid.current) {
          lastSaid.current = secs;
          slot.setAttribute("aria-valuenow", String(secs));
          slot.setAttribute("aria-valuetext", `${spoken(secs)} of ${spoken(DURATION)}`);
        }
      }),
    [clock, cutRef],
  );

  const fracFrom = (clientX: number) => {
    const el = slotRef.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    return clamp01((clientX - r.left) / Math.max(1, r.width));
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button > 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus();
    const f = fracFrom(e.clientX);
    dragRef.current = f;
    commit(f);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current < 0) return;
    const f = fracFrom(e.clientX);
    dragRef.current = f;
    commit(f);
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current < 0) return;
    dragRef.current = -1;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const base = here();
    let t: number;
    switch (e.key) {
      case "ArrowRight":
      case "ArrowUp":
        t = base + NUDGE;
        break;
      case "ArrowLeft":
      case "ArrowDown":
        t = base - NUDGE;
        break;
      case "PageUp":
        t = base + STRIDE;
        break;
      case "PageDown":
        t = base - STRIDE;
        break;
      case "Home":
        t = 0;
        break;
      case "End":
        t = DURATION - 0.25;
        break;
      default:
        return;
    }
    e.preventDefault();
    commit(t / DURATION);
  };

  return (
    <div className={styles.transport} role="group" aria-label="The record">
      <PlayControl clock={clock} />

      <div
        ref={slotRef}
        className={styles.chase}
        role="slider"
        tabIndex={0}
        aria-label="Position in the record"
        aria-valuemin={0}
        aria-valuemax={Math.round(DURATION)}
        aria-valuenow={0}
        aria-valuetext={`0 seconds of ${spoken(DURATION)}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
      >
        <div className={`${styles.chaseSeam} ${styles.cut}`} ref={seamRef} aria-hidden="true" />
        <div className={`${styles.chaseCut} ${styles.cut}`} ref={cutRef} aria-hidden="true" />
        <div className={styles.chaseHead} ref={headRef} aria-hidden="true" />
      </div>
    </div>
  );
}
