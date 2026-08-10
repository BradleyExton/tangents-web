"use client";

/**
 * Exposure I — the record, as a contact sheet.
 *
 * Frames on one sheet, each with a photograph in it and the title written in
 * the margin. Every frame has its own count, and the counts disagree, so the
 * sheet is never lit all at once: one frame blazes, cools to cyanotype, and
 * another goes off somewhere else on the page.
 *
 * The grease-pencil ring is the only thing here that answers to the record's
 * own grouping — it moves on to the next frame each time the record comes back
 * round. Nobody is told that. It just wanders in time.
 */

import { useEffect, useRef } from "react";
import { LINEUP, PHOTOS, RECORD, TRACKS, type Photo } from "@/lib/content";
import type { Clock } from "@/lib/useClock";
import styles from "@/app/flash/flash.module.css";
import { Shutter, useBulb } from "./Room";

interface FrameSpec {
  photo: Photo;
  num: string;
  title: string;
  len?: string;
  /** The sixth frame carries the sanctioned line instead of a title and a time. */
  note?: string;
  count: number;
  phase: number;
}

const SHEET: readonly FrameSpec[] = [
  { photo: PHOTOS.groupSuits, num: TRACKS[0].n, title: TRACKS[0].title, len: TRACKS[0].length, count: 5, phase: 0 },
  { photo: PHOTOS.dumpster, num: TRACKS[1].n, title: TRACKS[1].title, len: TRACKS[1].length, count: 7, phase: 2 },
  { photo: PHOTOS.masksGuns, num: TRACKS[2].n, title: TRACKS[2].title, len: TRACKS[2].length, count: 9, phase: 5 },
  { photo: PHOTOS.wallpaperSolo, num: TRACKS[3].n, title: TRACKS[3].title, len: TRACKS[3].length, count: 13, phase: 1 },
  { photo: PHOTOS.groupProps, num: TRACKS[4].n, title: TRACKS[4].title, len: TRACKS[4].length, count: 6, phase: 4 },
  {
    // The one frame on the sheet with their mark burned into it, and the one
    // that is not a named track. RECORD.unlistedNote is the only thing this
    // page is allowed to say about that, so it says exactly that.
    photo: PHOTOS.keyTeal,
    num: "",
    title: RECORD.unlistedNote,
    note: RECORD.unlistedNote,
    count: 11,
    phase: 3,
  },
];

function Frame({ spec }: { spec: FrameSpec }) {
  const ref = useBulb<HTMLElement>(spec.count, spec.phase);
  return (
    <figure className={`${styles.frame} ${styles.lamp}`} ref={ref} data-frame="">
      <div className={styles.plate}>
        <img src={spec.photo.src} alt={spec.photo.alt} loading="lazy" />
        <div className={styles.tint} aria-hidden="true" />
        <div className={styles.veil} aria-hidden="true" />
        <div className={styles.bloom} aria-hidden="true" />
        <span className={styles.mark} aria-hidden="true" />
      </div>
      {/* Written on the rebate, off the picture, the way you write on a contact
          sheet — so no caption is ever sitting on a blown highlight. */}
      <figcaption
        className={`${styles.margin} ${styles.exposed}${spec.note ? ` ${styles.marginNote}` : ""}`}
      >
        {spec.num ? <span className={styles.mnum}>{spec.num}</span> : null}
        {spec.note ? (
          <span className={styles.mnote}>{spec.note}</span>
        ) : (
          <>
            <span className={styles.mtitle}>{spec.title}</span>
            <span className={styles.mlen}>{spec.len}</span>
          </>
        )}
      </figcaption>
    </figure>
  );
}

function SheetFoot() {
  const ref = useBulb<HTMLDivElement>(8, 6);
  return (
    <div className={`${styles.sheetFoot} ${styles.lamp} ${styles.exposedDim}`} ref={ref}>
      <span>{LINEUP.notRecorded}</span>
      <span>
        {RECORD.title} &middot; {RECORD.trackCount} tracks &middot; {RECORD.runtime} &middot;{" "}
        {RECORD.formats}
      </span>
    </div>
  );
}

export function Sheet({ clock }: { clock: Clock }) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = listRef.current;
    if (!root) return;
    const figs = Array.from(root.querySelectorAll<HTMLElement>("[data-frame]"));
    if (figs.length === 0) return;
    // Under reduced motion the sheet is simply lit; the pencil stays put.
    if (clock.reduced()) {
      figs[0].setAttribute("data-mark", "1");
      return;
    }
    let cur = -1;
    const unsub = clock.subscribe((s) => {
      const g = s.grouping > 0 ? s.grouping : 16;
      const idx = Math.abs(Math.floor(s.step / g)) % figs.length;
      if (idx === cur) return;
      if (cur >= 0) figs[cur].removeAttribute("data-mark");
      figs[idx].setAttribute("data-mark", "1");
      cur = idx;
    });
    return () => {
      unsub();
      for (const f of figs) f.removeAttribute("data-mark");
    };
  }, [clock]);

  return (
    <section className={styles.section} id="record" data-fl-group="">
      <div className={styles.head}>
        <span className={styles.eyebrow}>Exposure I</span>
        <h2 className={styles.h}>The Sheet</h2>
      </div>

      <div className={styles.sheet} ref={listRef}>
        {SHEET.map((spec) => (
          <Frame key={spec.title} spec={spec} />
        ))}
      </div>

      <SheetFoot />
      <Shutter />
    </section>
  );
}
