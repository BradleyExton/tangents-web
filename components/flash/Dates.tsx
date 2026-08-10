"use client";

/**
 * Exposure II — the dates, each show firing in its turn.
 *
 * Four rows, four counts that do not divide into one another, so they go off
 * one after another in an order that never quite repeats. For the length of
 * the flash you can see the room behind the row; then it is gone and the date
 * is left in cyanotype, which is still perfectly readable.
 *
 * The sold-out night is struck through in grease pencil, the way you strike a
 * frame you are not going to print.
 */

import { PHOTOS, SHOWS, type Photo } from "@/lib/content";
import styles from "@/app/flash/flash.module.css";
import { Shutter, useBulb } from "./Room";

/** One count per show, and none of them agree. */
const COUNTS = [6, 7, 11, 13];
const PHASES = [0, 3, 1, 5];
const BEHIND: Photo[] = [
  PHOTOS.groupSuits,
  PHOTOS.groupProps,
  PHOTOS.masksGuns,
  PHOTOS.blindfold,
];

function ShowRow({ i }: { i: number }) {
  const show = SHOWS[i];
  const ref = useBulb<HTMLLIElement>(COUNTS[i % COUNTS.length], PHASES[i % PHASES.length]);
  const behind = BEHIND[i % BEHIND.length];
  return (
    <li
      className={`${styles.show} ${styles.lamp}${show.soldOut ? ` ${styles.struck}` : ""}`}
      ref={ref}
    >
      <span className={styles.showShot} aria-hidden="true">
        <img src={behind.src} alt="" loading="lazy" />
      </span>

      <span className={`${styles.showDate} ${styles.exposed}`}>
        {show.day}
        <span className={styles.showMonth}>.{show.month}</span>
      </span>

      <span className={styles.showWhere}>
        <span className={`${styles.showCity} ${styles.exposed}`}>{show.city}</span>
        <span className={`${styles.showVenue} ${styles.exposedDim}`}>{show.venue}</span>
      </span>

      <span className={`${styles.showState} ${styles.exposedDim}`}>
        {show.soldOut ? (
          "Sold out"
        ) : (
          // No ticket link has been supplied. Saying so is a fact about this
          // page; pretending otherwise would be a claim about the band.
          <span className={styles.unset}>
            Tickets
            <span className={styles.vh}> — not linked on this sheet</span>
          </span>
        )}
      </span>
    </li>
  );
}

export function Dates() {
  return (
    <section className={styles.section} id="live" data-fl-group="">
      <div className={styles.head}>
        <span className={styles.eyebrow}>Exposure II</span>
        <h2 className={styles.h}>Live</h2>
      </div>

      <ol className={styles.shows}>
        {SHOWS.map((s, i) => (
          <ShowRow key={s.date + s.city} i={i} />
        ))}
      </ol>

      <p className={`${styles.legend} ${styles.exposedDim}`}>
        <span className={styles.legendMark} aria-hidden="true" />
        Not linked on this sheet.
      </p>

      <Shutter />
    </section>
  );
}
