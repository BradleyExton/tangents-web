"use client";

/**
 * The dates. One rectangular aperture per show, knocked through the same wall,
 * the same photograph behind it. The city is the strip of plaster left
 * standing across the hole. The show that has sold out is bricked up: the
 * aperture is there, and behind it is only the dark of the room.
 *
 * They open as you come to them. Each one is shuttered down to the strip its
 * city is written across until it nears the middle of the screen, then the
 * plaster draws up off it and the whole room is in the window; carry on and it
 * shutters back down behind you. The four have four slightly different reaches,
 * so the row opens across the wall rather than all at once, and the plaster
 * comes off the top so the city and the date are legible the whole time.
 *
 * The shuttering is a clip on the aperture, never a move: the photograph inside
 * it stays registered to the wall, so a half-shut window and a wide open one
 * are still the same continuous picture.
 */

import { SHOWS } from "@/lib/content";
import styles from "./shed.module.css";
import { useCut, useFit, useStage } from "./useWall";

const CYC = [4, 12, 3, 6];
const AMPY = [0.26, -0.3, 0.34, 0.22];
const AMPX = [0, 0.05, -0.04, 0];
const CLIP = [styles.c0, styles.c1, styles.c2, styles.c3];
/** How far ahead each one starts to open. Staggered, so the row unrolls. */
const SPAN = [0.44, 0.52, 0.6, 0.68];
/** How much of the window is still open when it is fully shuttered. */
const SHUTTERED = 0.3;

function Aperture({ i }: { i: number }) {
  const show = SHOWS[i];
  const shut = show.soldOut;
  const glass = useCut<HTMLDivElement>(
    CYC[i % CYC.length],
    AMPY[i % AMPY.length],
    AMPX[i % AMPX.length],
    false,
    `window ${show.city}`,
  );
  const city = useFit<HTMLSpanElement>({ wFrac: 0.84 });
  const { anchorRef } = useStage<HTMLDivElement>({
    span: SPAN[i % SPAN.length],
    eps: 0.006,
    apply: (el, open) => {
      const t = (1 - open) * (1 - SHUTTERED) * 100;
      el.style.clipPath = `inset(${t.toFixed(1)}% 0% 0% 0%)`;
    },
  });

  return (
    <li className={styles.show}>
      <div className={styles.window}>
        <div className={styles.shutter} ref={anchorRef}>
          <div
            ref={shut ? undefined : glass}
            className={
              `${styles.glass} ${CLIP[i % CLIP.length]}` +
              (shut ? ` ${styles.windowShut}` : "")
            }
          />
        </div>
        <span className={styles.city} ref={city}>
          {show.city}
        </span>
      </div>
      <div className={styles.showMeta}>
        <span className={styles.showDate}>{show.date}</span>
        <span className={styles.showVenue}>{show.venue}</span>
        {show.soldOut ? <span className={styles.sold}>Sold out</span> : null}
      </div>
    </li>
  );
}

export default function Dates() {
  return (
    <section className={styles.section} id="live">
      <div className={styles.sectionHead}>
        <h2 className={styles.lbl}>Live</h2>
        <div className={styles.lblK}>{SHOWS.length} shows</div>
      </div>
      <ol className={styles.dates}>
        {SHOWS.map((s, i) => (
          <Aperture key={s.date} i={i} />
        ))}
      </ol>
    </section>
  );
}
