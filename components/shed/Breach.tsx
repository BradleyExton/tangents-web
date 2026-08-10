"use client";

/**
 * The breach.
 *
 * Between the name and the running order there is a stretch of wall with
 * nothing cut in it but one scored line. Scroll into it and the wall comes
 * apart along that line: the plaster draws back off the top and the bottom and
 * for about a screen's worth of scrolling there is no wall at all, only the
 * room. Keep going and it closes again, and the running order is underneath.
 *
 * This can only happen here. The photograph is fixed to the viewport and every
 * hole in the page samples it at the same registration, so the breach is not a
 * picture being revealed — it is the *same* picture the name was cut out of,
 * with the wall taken away from in front of it. The letters of the name, the
 * album title and the breach are all one continuous photograph; you have simply
 * stopped looking at it through holes for a moment.
 *
 * Two things keep it honest:
 *
 *   - The aperture is measured off where the empty band actually is on screen
 *     each frame and inset inside it, so it is contained in the band by
 *     construction, at any band height, on any viewport, at any point in the
 *     opening. There is no scroll position at which it can reach type.
 *   - The cut is the whole viewport and never drifts, so at every scroll
 *     position it samples exactly the pixels behind it. A full-screen cut has
 *     no room to drift anyway: the photograph only just covers the screen, so
 *     the clamp would take any amplitude straight back off it again.
 */

import { useRef } from "react";
import styles from "./shed.module.css";
import { useStage, useViewportCut } from "./useWall";

/** How far inside the empty band the opening stays, as a fraction of it. */
const MARGIN = 0.12;
/** Below this the wall is intact, and the panel is taken out of the picture. */
const SHUT = 0.004;

/** How much scrolling the wall takes to come apart and close again. */
const SPAN = (vw: number) => (vw < 560 ? 0.52 : 0.34);

export default function Breach() {
  const cutRef = useViewportCut<HTMLDivElement>("the breach");
  const shutRef = useRef(false);

  const { anchorRef, targetRef } = useStage<HTMLDivElement, HTMLDivElement>({
    // Narrow, so the wall is shut again long before either section is being
    // read. See the note above.
    //
    // Wider on a phone. The span is in viewport heights, and a viewport height
    // on a phone is a fraction of one thumb flick — at the wide-screen setting
    // the wall came apart and closed again inside a single gesture, which is
    // not long enough to notice that there is no wall. The band it opens
    // inside is measured live, so a slower opening is contained exactly as
    // tightly as a fast one.
    span: SPAN,
    eps: 0.004,
    // Held open when the visitor has asked for less motion: a still window on
    // the room, rather than a blank stretch of plaster with nothing in it.
    atRest: 1,
    apply: (el, open, _signed, box) => {
      // Most of the page is nowhere near this band, and a full-bleed panel is
      // the one thing here expensive enough to be worth taking out of the
      // picture entirely. The scored line the wall comes apart along is drawn
      // on the band itself, not on this panel, so it stays behind.
      if (open < SHUT) {
        if (!shutRef.current) {
          shutRef.current = true;
          el.style.visibility = "hidden";
        }
        return;
      }
      if (shutRef.current) {
        shutRef.current = false;
        el.style.visibility = "";
      }

      const m = box.height * MARGIN;
      const top = box.top + m;
      const bot = box.top + box.height - m;
      const mid = (top + bot) / 2;
      const half = ((bot - top) / 2) * open;
      const st = el.style;
      // Written as custom properties rather than straight to the cut, because
      // the two plaster lips have to travel with the edges of the opening and
      // they live outside it.
      st.setProperty("--lipTop", `${(mid - half).toFixed(1)}px`);
      st.setProperty("--lipBot", `${(mid + half).toFixed(1)}px`);
      st.setProperty("--clipBot", `${(box.vh - mid - half).toFixed(1)}px`);
      st.setProperty("--breach", open.toFixed(3));
    },
  });

  return (
    <>
      <div className={styles.gap} ref={anchorRef}>
        <p className={styles.gapNote}>Behind the wall</p>
      </div>

      <div className={styles.breach} ref={targetRef} aria-hidden="true">
        <div className={`${styles.breachCut} ${styles.cut}`} ref={cutRef} />
        <div className={styles.lipTop} />
        <div className={styles.lipBot} />
      </div>
    </>
  );
}
