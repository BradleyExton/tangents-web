"use client";

import styles from "@/app/plate/plate.module.css";
import { ALBUM, BAND, CITY, EMAIL, PHOTOS, TAGLINE } from "@/lib/content";
import { ColourBar, Elsewhere, InkPhoto, InkType } from "./Ink";
import { Plate } from "./Plate";

/**
 * Plate 04 — the colophon.
 *
 * The last plate on the sheet: where it was printed, in what, and who to write
 * to. The album title is the biggest thing on it and takes the whole of the
 * remaining separation, so the sheet ends the way it opened.
 */
export function ColophonPlate() {
  return (
    <Plate id="contact" slug="Plate 04 · Colophon" amp={1.3} phase={1.6}>
      <div className={styles.colArt} aria-hidden="true">
        <InkPhoto
          src={PHOTOS.groupProps.src}
          alt={PHOTOS.groupProps.alt}
          position="50% 42%"
          weight={0.7}
        />
      </div>

      <InkType as="h2" className={styles.colWord} weight={1.5}>
        {ALBUM}
      </InkType>
      <p className={styles.caption}>
        <span className={styles.rule} />
        <span>{TAGLINE}</span>
        <span className={styles.rule} />
      </p>

      {/* The imprint. The address is struck on in solid ink, the way a shop
          stamps a finished sheet, and it carries the plate's own separation —
          so the one thing on the page a stranger most needs is also the most
          obviously printed on this press. The particulars hang off it. */}
      <div className={styles.imprint}>
        <div className={styles.stamp}>
          <span className={styles.stampKey}>Booking</span>
          <a className={styles.stampVal} href={`mailto:${EMAIL}`}>
            {EMAIL}
          </a>
        </div>

        <dl className={styles.particulars}>
          <div className={styles.particular}>
            <dt className={styles.colKey}>Printed in</dt>
            <dd className={styles.colVal}>{CITY}</dd>
          </div>
          <div className={styles.particular}>
            <dt className={styles.colKey}>Elsewhere</dt>
            <dd className={styles.colVal}>
              <Elsewhere />
            </dd>
          </div>
          <div className={styles.particular}>
            <dt className={styles.colKey}>Docket</dt>
            <dd className={styles.colVal}>
              <a className={styles.docket} href="/">
                <span className={styles.docketMark} aria-hidden="true" />
                <span className={styles.docketText}>
                  Four jobs on this press
                </span>
              </a>
            </dd>
          </div>
        </dl>
      </div>

      <ColourBar className={styles.colBar} />

      <p className={styles.colFoot}>
        <span>
          {BAND} &mdash; {ALBUM}
        </span>
        <span>Two inks, cyan and magenta, never quite on top of each other.</span>
      </p>
    </Plate>
  );
}
