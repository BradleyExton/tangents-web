"use client";

import styles from "@/app/plate/plate.module.css";
import { LINEUP, PHOTOS } from "@/lib/content";
import { ColourBar, InkPhoto, InkType } from "./Ink";
import { Plate } from "./Plate";

/**
 * Plate 02 — the proof.
 *
 * Three pictures pulled off the same press. Each is its own window with its own
 * trimmed edge, and each takes the ink separation a little differently, the way
 * a proof sheet shows you what the plate is doing before you commit the run.
 */
export function ProofPlate() {
  return (
    <Plate id="proof" slug="Plate 02 · Proof" amp={1.25} phase={0.8}>
      <header className={styles.head}>
        <InkType as="h2" className={styles.headWord} weight={1.1}>
          Proof
        </InkType>
        <p className={styles.headNote}>Pulled in two inks, before the run.</p>
      </header>

      <div className={styles.proof}>
        <figure className={`${styles.frame} ${styles.frameWide}`}>
          <InkPhoto
            src={PHOTOS.groupSuits.src}
            alt={PHOTOS.groupSuits.alt}
            position="50% 38%"
            weight={1.2}
          />
          <figcaption className={styles.frameCap}>
            <span>A</span> Suits, one of them smoking
          </figcaption>
        </figure>

        <figure className={`${styles.frame} ${styles.frameSquare}`}>
          <InkPhoto
            src={PHOTOS.dumpster.src}
            alt={PHOTOS.dumpster.alt}
            position="50% 46%"
            weight={0.75}
          />
          <figcaption className={styles.frameCap}>
            <span>B</span> Standing in it, and in the puddle
          </figcaption>
        </figure>

        <figure className={`${styles.frame} ${styles.frameTall}`}>
          <InkPhoto
            src={PHOTOS.masksGuns.src}
            alt={PHOTOS.masksGuns.alt}
            position="52% 34%"
            weight={1.45}
          />
          <figcaption className={styles.frameCap}>
            <span>C</span> Mesh, and white plastic
          </figcaption>
        </figure>
      </div>

      <p className={styles.lineup}>
        <span className={styles.rule} />
        <span>{LINEUP.notRecorded}</span>
      </p>

      <ColourBar className={styles.proofBar} />
    </Plate>
  );
}
