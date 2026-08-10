"use client";

import styles from "@/app/plate/plate.module.css";
import { PHOTOS, SHOWS } from "@/lib/content";
import { InkPhoto, InkType } from "./Ink";
import { Plate } from "./Plate";

/**
 * Plate 03 — the run list.
 *
 * The sheet's own record of the run: what goes through, where, in what order.
 * The dates are the only two-ink type on the plate, so the numerals separate
 * as the plate drifts and fuse as it lands. A completed run is overprinted.
 */
export function RunPlate() {
  return (
    <Plate id="live" slug="Plate 03 · Run list" amp={1} phase={1.2}>
      <div className={styles.runArt} aria-hidden="true">
        <InkPhoto
          src={PHOTOS.groupBasement.src}
          alt={PHOTOS.groupBasement.alt}
          position="50% 40%"
          weight={0.6}
        />
      </div>

      <header className={styles.head}>
        <InkType as="h2" className={styles.headWord} weight={1.1}>
          Run list
        </InkType>
        <p className={styles.headNote}>Four impressions, September.</p>
      </header>

      <div className={styles.runHead} aria-hidden="true">
        <span>Date</span>
        <span>City</span>
        <span>Venue</span>
        <span>Status</span>
      </div>

      <ul className={styles.run}>
        {SHOWS.map((s) => (
          <li
            key={s.date}
            className={s.soldOut ? `${styles.runRow} ${styles.runDone}` : styles.runRow}
          >
            <InkType className={styles.runDate} weight={1.25}>
              {s.date}
            </InkType>
            <span className={styles.runCity}>{s.city}</span>
            <span className={styles.runVenue}>{s.venue}</span>
            <span className={styles.runStatus}>
              {s.soldOut ? (
                <span className={styles.overprint}>Sold out</span>
              ) : (
                /* No ticket address exists yet, so this goes to the one
                   address on the sheet that does. The footnote below says so
                   rather than letting the word imply a box office. */
                <a className={styles.ticket} href="#contact">
                  Tickets
                  <span className={styles.mark} aria-hidden="true">
                    &deg;
                  </span>
                  <span className={styles.sr}>
                    {" "}
                    for {s.city} &mdash; goes to the booking address
                  </span>
                </a>
              )}
            </span>
          </li>
        ))}
      </ul>

      <p className={styles.note}>
        <span className={styles.mark} aria-hidden="true">
          &deg;
        </span>
        No ticket address is set on this sheet. These go to the booking address
        in the colophon.
      </p>
    </Plate>
  );
}
