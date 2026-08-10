"use client";

import { useEffect, useRef } from "react";
import styles from "@/app/plate/plate.module.css";
import { usePress } from "./press";

interface PlateProps {
  id?: string;
  /** The plate's own slug, printed in its margin the way a press sheet carries one. */
  slug?: string;
  bias?: number;
  amp?: number;
  phase?: number;
  hero?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * One plate on the sheet.
 *
 * The registration targets and the hairline edge are laid on the plate's real
 * printed area — the box the content actually occupies — not scattered in the
 * corners of the window. They carry the ink they belong to, so they drift with
 * it and converge when the plate comes into register.
 */
export function Plate({
  id,
  slug,
  bias = 0.3,
  amp = 1,
  phase = 0,
  hero = false,
  className,
  children,
}: PlateProps) {
  const ref = useRef<HTMLElement | null>(null);
  const press = usePress();

  useEffect(() => {
    const el = ref.current;
    if (!el || !press) return;
    return press.add({
      el,
      bias,
      amp,
      phase,
      hero,
      top: 0,
      bottom: 0,
      width: 0,
      height: 0,
      // Registered as near, so the very first frame that finds a plate out
      // past the gate is a change and puts the class on it. Registered as
      // far, the first frame would agree with itself and the class would
      // never be written until the plate had been on the window once.
      near: true,
      side: 0,
      fb: -1,
      fc: -1,
      fs: -1,
    });
  }, [press, bias, amp, phase, hero]);

  return (
    <section
      id={id}
      ref={ref}
      className={className ? `${styles.plate} ${className}` : styles.plate}
    >
      {/* The plate's own ground: a stock wash over whatever photograph the
          plate carries, then this plate's pair of line screens, printed in
          ink and laid UNDER the type. The fixed press screen lifts off the
          sheet below the hero — see .screen — and this is where the
          interference goes instead, so it falls behind the words rather than
          across them. */}
      {hero ? null : (
        <div className={styles.ground} aria-hidden="true">
          <span className={styles.wash} />
          <span className={`${styles.grain} ${styles.grainA}`} />
          <span className={`${styles.grain} ${styles.grainB}`} />
        </div>
      )}

      <div className={styles.trim} aria-hidden="true">
        <span className={`${styles.edge} ${styles.inkc}`} />
        <span className={`${styles.edge} ${styles.inkm}`} />
        <span className={`${styles.target} ${styles.inkc} ${styles.tl}`} />
        <span className={`${styles.target} ${styles.inkm} ${styles.tl}`} />
        <span className={`${styles.target} ${styles.inkc} ${styles.tr}`} />
        <span className={`${styles.target} ${styles.inkm} ${styles.tr}`} />
        <span className={`${styles.target} ${styles.inkc} ${styles.bl}`} />
        <span className={`${styles.target} ${styles.inkm} ${styles.bl}`} />
        <span className={`${styles.target} ${styles.inkc} ${styles.br}`} />
        <span className={`${styles.target} ${styles.inkm} ${styles.br}`} />
      </div>
      {slug ? (
        <div className={styles.slug} aria-hidden="true">
          {slug}
        </div>
      ) : null}
      <div className={styles.measure}>{children}</div>
    </section>
  );
}
