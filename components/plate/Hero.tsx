"use client";

import styles from "@/app/plate/plate.module.css";
import { ALBUM, BAND, PHOTOS, TAGLINE } from "@/lib/content";
import { Elsewhere, InkPhoto, InkType } from "./Ink";
import { Plate } from "./Plate";

/**
 * Plate 00. The sheet is set up on this one, so it is the plate the two line
 * screens are keyed to: it comes into register on the press's own crossing,
 * whether or not anybody scrolls — every thirteen seconds at rest, and about
 * every six once the record is running.
 *
 * It no longer carries a control strip or a play button of its own. Both went
 * into the ink duct, which is fixed to the foot of the window: at the top of
 * the sheet that is exactly where the hero's own furniture used to sit, and it
 * is still there four thousand pixels later.
 */
export function Hero() {
  return (
    <Plate hero bias={1} amp={1} className={styles.pHero}>
      <div className={styles.heroArt} aria-hidden="true">
        <InkPhoto
          src={PHOTOS.blindfold.src}
          alt={PHOTOS.blindfold.alt}
          position="50% 26%"
          bleed="4%"
          weight={1.15}
        />
      </div>
      <div className={styles.vignette} aria-hidden="true" />

      <div className={styles.heroGrid}>
        <div className={styles.heroTop}>
          {/* The way back to the chooser, in the sheet's own language: the
              docket is the paperwork that says what else is on the run. A
              plain <a>, not a router link, so every world arrives on a fresh
              document the way the foundation expects. */}
          <span className={styles.heroMark}>
            <span className={styles.label}>{BAND}</span>
            <a className={styles.docket} href="/">
              <span className={styles.docketMark} aria-hidden="true" />
              <span className={styles.docketText}>Docket &mdash; four jobs</span>
            </a>
          </span>
          <span className={styles.labelDim}>Two inks &middot; out of register</span>
          <span className={styles.label}>{ALBUM}</span>
        </div>

        <div className={styles.heroMid}>
          <InkType as="h1" className={styles.wordmark} weight={1.4}>
            {BAND}
          </InkType>
          <p className={styles.caption}>
            <span className={styles.rule} />
            <span>{TAGLINE}</span>
            <span className={styles.rule} />
          </p>
        </div>

        <div className={styles.heroBot}>
          <span className={styles.cueLabel} aria-hidden="true">
            Turn the sheet
          </span>
          <Elsewhere />
        </div>
      </div>
    </Plate>
  );
}
