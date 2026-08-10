"use client";

/**
 * Exposure III — the last frame on the roll.
 *
 * The address is a lamp like everything else: it blazes, cools to cyanotype,
 * and stays legible. Two counts again, so the address and the photograph beside
 * it are almost never lit at the same moment.
 */

import { CITY, EMAIL, LINKS, PENDING_LINKS, PHOTOS } from "@/lib/content";
import styles from "@/app/flash/flash.module.css";
import { Shutter, useBulb } from "./Room";

export function Booking() {
  const cardRef = useBulb<HTMLDivElement>(7, 0);
  const plateRef = useBulb<HTMLDivElement>(11, 4);
  const footRef = useBulb<HTMLDivElement>(9, 2);
  const photo = PHOTOS.dumpster;

  return (
    <section className={styles.section} id="contact" data-fl-group="">
      <div className={styles.head}>
        <span className={styles.eyebrow}>Exposure III</span>
        <h2 className={styles.h}>Booking</h2>
      </div>

      <div className={styles.book}>
        <div className={`${styles.bookCard} ${styles.lamp}`} ref={cardRef}>
          <a className={styles.mail} href={`mailto:${EMAIL}`}>
            {EMAIL}
          </a>
          <div className={`${styles.bookMeta} ${styles.exposedDim}`}>
            <span>{CITY}</span>
            {PENDING_LINKS.map((l) => (
              <span key={l.label} className={styles.unset}>
                {l.label}
                <span className={styles.vh}> — not linked on this sheet</span>
              </span>
            ))}
          </div>

          <p className={`${styles.legend} ${styles.exposedDim}`}>
            <span className={styles.legendMark} aria-hidden="true" />
            Not linked on this sheet.
          </p>
        </div>

        <div className={`${styles.plate} ${styles.bookPlate} ${styles.lamp}`} ref={plateRef}>
          <img src={photo.src} alt={photo.alt} loading="lazy" />
          <div className={styles.tint} aria-hidden="true" />
          <div className={styles.veil} aria-hidden="true" />
          <div className={styles.bloom} aria-hidden="true" />
        </div>
      </div>

      <div className={`${styles.colophon} ${styles.lamp} ${styles.exposedDim}`} ref={footRef}>
        <span>Tangents &middot; {CITY}</span>
        <a className={styles.ways} href="/">
          <span className={styles.waysArrow} aria-hidden="true" />
          Four ways
        </a>
      </div>

      <Shutter />
    </section>
  );
}
