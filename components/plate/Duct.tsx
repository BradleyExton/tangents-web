"use client";

import type { RefObject } from "react";
import styles from "@/app/plate/plate.module.css";
import { DURATION } from "@/lib/song";
import type { Clock } from "@/lib/useClock";
import { PlayControl } from "./PlayControl";
import { runText } from "./press";

/**
 * The ink duct.
 *
 * The printer's control strip at the foot of the hero, promoted to a piece of
 * furniture that stays with the sheet the whole way down. It is fixed to the
 * bottom of the window and the sheet reserves its height, so it never covers
 * anything and nothing has to be scrolled out from under it.
 *
 * Position is the run itself: ink is laid down in the trough from the left,
 * cyan in the upper lane and magenta in the lower, with the overprint hairline
 * between them brightening whenever the two screens cross. The wet edge and the
 * registration target ride at the head of the ink. There is no clock on it and
 * there is no number on it — how far through you are is how much of the strip
 * has been printed.
 *
 * It is seekable. A real `input[type=range]` lies over the trough at full
 * height, transparent: it drags, it takes a click anywhere along the run, it
 * takes Home/End and the arrow keys, and it announces where it is. The graphic
 * is driven from a custom property by the route's one frame callback, so
 * nothing here re-renders while the record runs.
 *
 * Nothing in here blends. A fixed layer with `mix-blend-mode` takes the whole
 * scrolling document as its backdrop and paints at the wrong offset, which is
 * why the control strip on the plates cannot simply be reused as-is.
 */
export function Duct({
  clock,
  rootRef,
  inputRef,
  scrubRef,
}: {
  clock: Clock;
  rootRef: RefObject<HTMLDivElement | null>;
  inputRef: RefObject<HTMLInputElement | null>;
  /** Set while a pointer is down on the seek, so the frame loop stops writing
   *  the value back and fighting the drag. */
  scrubRef: RefObject<boolean>;
}) {
  const seekTo = (input: HTMLInputElement) => {
    const v = Number(input.value);
    if (!Number.isFinite(v)) return;
    clock.seek(v);
    input.setAttribute("aria-valuetext", runText(v));
    const root = rootRef.current;
    if (root) {
      root.style.setProperty(
        "--run",
        (DURATION > 0 ? Math.min(1, v / DURATION) : 0).toFixed(4),
      );
    }
  };

  return (
    <div
      className={styles.duct}
      ref={rootRef}
      role="group"
      /* Spoken, never seen. Clarity beats the sheet's own voice here. */
      aria-label="Record player"
    >
      {/* The duct's own lip: one rule per ink, struck a hair apart. */}
      <span className={styles.ductLip} aria-hidden="true">
        <span className={`${styles.ductLipInk} ${styles.ductLipC}`} />
        <span className={`${styles.ductLipInk} ${styles.ductLipM}`} />
      </span>

      <PlayControl clock={clock} />

      <div className={styles.track}>
        <span className={styles.rail} aria-hidden="true">
          <span className={styles.railCells} />
          <span className={`${styles.lane} ${styles.laneC}`} />
          <span className={`${styles.lane} ${styles.laneM}`} />
          <span className={styles.laneOver} />
          <span className={styles.inkHead}>
            <span className={styles.wet} />
            <span className={styles.headMark} />
          </span>
        </span>
        <input
          ref={inputRef}
          className={styles.seek}
          type="range"
          min={0}
          max={Math.floor(DURATION)}
          /* Five seconds an arrow press, a tenth of the run on a page key.
             One second a press is forty presses to move a plate's width. */
          step={5}
          defaultValue={0}
          aria-label="Run position"
          aria-valuetext="At the head of the run"
          onChange={(e) => seekTo(e.currentTarget)}
          onPointerDown={() => {
            scrubRef.current = true;
          }}
          onPointerUp={() => {
            scrubRef.current = false;
          }}
          onPointerCancel={() => {
            scrubRef.current = false;
          }}
          onBlur={() => {
            scrubRef.current = false;
          }}
        />
      </div>

      {/* The densitometer. It reads the ink going down, so it is never still —
          the resting press still lays ink, only less of it. */}
      <span className={styles.density} aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={styles.densPatch}
            style={{ ["--s" as string]: (1 - i * 0.13).toFixed(2) }}
          />
        ))}
      </span>
    </div>
  );
}
