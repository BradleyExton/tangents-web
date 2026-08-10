"use client";

import styles from "@/app/plate/plate.module.css";
import { PHOTOS, RECORD, TRACKS } from "@/lib/content";
import { InkPhoto, InkType } from "./Ink";
import { Plate } from "./Plate";

/**
 * Plate 01 — the index.
 *
 * A printed index, set to a measure: numeral, title, leader dots, running
 * time. The numerals are the only thing here set in two inks, so they are what
 * splits when the plate is off register and what fuses to paper white when it
 * arrives. Six to nine are ruled in but not set — the record is nine tracks
 * and five of them are named.
 */
export function IndexPlate() {
  const unset = ["06", "07", "08", "09"];

  return (
    <Plate id="index" slug="Plate 01 · Index" amp={0.85} phase={0.4}>
      <div className={styles.indexArt} aria-hidden="true">
        <InkPhoto
          src={PHOTOS.wallpaperSolo.src}
          alt={PHOTOS.wallpaperSolo.alt}
          position="62% 34%"
          weight={0.8}
        />
      </div>

      <header className={styles.head}>
        <InkType as="h2" className={styles.headWord} weight={1.1}>
          Index
        </InkType>
        <p className={styles.headNote}>
          The running order, set to a measure.
        </p>
      </header>

      <ol className={styles.index}>
        {TRACKS.map((t) => (
          <li key={t.n} className={styles.row}>
            <InkType className={styles.rowN}>{t.n}</InkType>
            <span className={styles.rowTitle}>{t.title}</span>
            <span className={styles.leader} aria-hidden="true" />
            <InkType className={styles.rowTime} weight={0.55}>
              {t.length}
            </InkType>
          </li>
        ))}
        {unset.map((n) => (
          <li key={n} className={`${styles.row} ${styles.rowUnset}`}>
            <span className={styles.rowN}>{n}</span>
            <span className={styles.rowTitle} />
            <span className={styles.leader} aria-hidden="true" />
            <span className={styles.rowTime} />
          </li>
        ))}
      </ol>

      <p className={styles.indexFoot}>
        <span>{RECORD.unlistedNote}</span>
        <span>
          {RECORD.trackCount} tracks &middot; {RECORD.runtime} &middot;{" "}
          {RECORD.formats}
        </span>
      </p>
    </Plate>
  );
}
