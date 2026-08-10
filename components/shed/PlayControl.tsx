"use client";

import type { Clock } from "@/lib/useClock";
import { useTransport } from "@/lib/useClock";
import styles from "./shed.module.css";

/** A leaf, so the label changing re-renders nothing but itself. */
export default function PlayControl({ clock }: { clock: Clock }) {
  const playing = useTransport(clock);
  return (
    <button
      className={styles.play}
      type="button"
      onClick={() => clock.toggle()}
      aria-pressed={playing}
      aria-label={playing ? "Pause the record" : "Play the record"}
    >
      <span className={styles.tri} aria-hidden="true" />
      {/* The full phrase where there is room for it, the bare verb where there
          is not. The stylesheet picks between them, so neither may carry the
          accessible name — that is on the button, and it does not change with
          the width of the screen. */}
      <span className={styles.playLong} aria-hidden="true">
        {playing ? "Pause" : "Play the record"}
      </span>
      <span className={styles.playShort} aria-hidden="true">
        {playing ? "Pause" : "Play"}
      </span>
    </button>
  );
}
