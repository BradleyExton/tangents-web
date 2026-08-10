"use client";

/**
 * The record. The album title and every track title are holes cut in the same
 * wall, each one measured to fill the room it has and each one sliding on a
 * count of its own. The numbers and the running times are printed on the
 * plaster; only the titles are cut.
 *
 * The titles are measured to a common *height*, not to a common width. Fitting
 * each one to the width of its own box made a four-letter title half again as
 * tall as a ten-letter one, and five titles at five sizes are five posters. At
 * one height they are one running order, and the ragged right edge that the
 * wall wants comes free from the lengths of the words themselves.
 */

import { RECORD, TRACKS } from "@/lib/content";
import styles from "./shed.module.css";
import { useCutFit } from "./useWall";

const CYC = [16, 6, 24, 8, 12];
const AMPY = [0.3, -0.26, 0.34, -0.22, 0.28];
const AMPX = [0.06, 0, -0.05, 0.04, 0];

/**
 * The height of one line of the running order. Two rows sit in the eye at once
 * at this size, so the list can be scanned rather than scrolled through.
 * A width cap can still pull an individual title back; nothing pushes it up.
 */
const rowHeight = (vw: number) =>
  vw < 781
    ? Math.min(64, Math.max(38, vw * 0.15))
    : Math.min(112, Math.max(56, vw * 0.075));

/** The album title is the one cut here that is allowed to be enormous. */
const moltHeight = (_vw: number, vh: number) => Math.min(vh * 0.44, 440);

function TrackRow({ i }: { i: number }) {
  const t = TRACKS[i];
  const ref = useCutFit<HTMLSpanElement>(
    { cycle: CYC[i % CYC.length], ampY: AMPY[i % AMPY.length], ampX: AMPX[i % AMPX.length] },
    { wFrac: 1, hPx: rowHeight, minPx: 26 },
  );
  return (
    <li className={styles.trackRow}>
      <span className={styles.trackNo}>{t.n}</span>
      <span className={styles.trackTitleBox}>
        <span className={styles.trackTitle} ref={ref}>
          {t.title}
        </span>
        {/* Ruled from the end of the title to the running time, so a wide row
            still reads as one line instead of two stranded facts. */}
        <span className={styles.leader} aria-hidden="true" />
      </span>
      <span className={styles.trackTime}>{t.length}</span>
    </li>
  );
}

export default function Record() {
  const moltRef = useCutFit<HTMLSpanElement>(
    { cycle: 48, ampY: 0.4 },
    { wFrac: 1, hPx: moltHeight },
  );

  return (
    <section className={styles.section} id="record">
      <div className={styles.sectionHead}>
        <h2 className={styles.lbl}>The record</h2>
        <div className={styles.lblK}>
          {RECORD.trackCount} tracks &middot; {RECORD.runtime} &middot; {RECORD.formats}
        </div>
      </div>

      <div className={styles.moltBox}>
        <span className={styles.molt} ref={moltRef}>
          {RECORD.title}
        </span>
      </div>

      <ol className={styles.tracks}>
        {TRACKS.map((t, i) => (
          <TrackRow key={t.n} i={i} />
        ))}
      </ol>

      <p className={styles.unlisted}>{RECORD.unlistedNote}</p>
    </section>
  );
}
