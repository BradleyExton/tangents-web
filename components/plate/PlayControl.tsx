"use client";

import styles from "@/app/plate/plate.module.css";
import type { Clock } from "@/lib/useClock";
import { useTransport } from "@/lib/useClock";

/**
 * The lever at the head of the ink duct.
 *
 * A leaf, so that the two times a session changes play state nothing larger
 * than this button re-renders. The press is already running when you arrive;
 * this locks it to the record.
 */
export function PlayControl({ clock }: { clock: Clock }) {
  const playing = useTransport(clock);
  return (
    <button
      type="button"
      className={playing ? `${styles.lever} ${styles.leverOn}` : styles.lever}
      onClick={() => clock.toggle()}
      aria-pressed={playing}
    >
      <span className={styles.leverMark} aria-hidden="true" />
      <span className={styles.leverText}>
        {playing ? "Stop the press" : "Run the record"}
      </span>
    </button>
  );
}
