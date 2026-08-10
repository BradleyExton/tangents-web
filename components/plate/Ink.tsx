"use client";

import styles from "@/app/plate/plate.module.css";
import { LINKS, PENDING_LINKS, isPending } from "@/lib/content";

/**
 * The off-site links, set honestly.
 *
 * Two of the four have no address yet — `LINKS` carries them as `#`. They used
 * to be set exactly like the two that resolve, which is a small lie the sheet
 * told every visitor who clicked one. An unresolved one is now plain type with
 * a degree mark against it and a footnote saying what the mark means; it is
 * not a link, so it is not in the tab order and it does not take a click that
 * goes nowhere.
 *
 * The note is a statement about this sheet, in the same key as "not recorded
 * on this sheet". It makes no claim about the band.
 */
export function Elsewhere({ className }: { className?: string }) {
  const anyUnset = PENDING_LINKS.length > 0;
  return (
    <div
      className={className ? `${styles.elsewhere} ${className}` : styles.elsewhere}
    >
      <nav className={styles.nav} aria-label="Elsewhere">
        {LINKS.map((l) =>
          isPending(l) ? (
            <span key={l.label} className={styles.navUnset}>
              {l.label}
              <span className={styles.mark} aria-hidden="true">
                &deg;
              </span>
              <span className={styles.sr}> &mdash; address not set yet</span>
            </span>
          ) : (
            <a key={l.label} href={l.href}>
              {l.label}
            </a>
          ),
        )}
      </nav>
      {anyUnset ? (
        <p className={styles.unsetNote}>
          <span className={styles.mark} aria-hidden="true">
            &deg;
          </span>
          No address on this sheet yet.
        </p>
      ) : null}
    </div>
  );
}

/**
 * Type set on the press.
 *
 * Two impressions of the same word, one in each ink, screened over each other.
 * Where they land on top of one another the two inks make paper white and the
 * word is simply legible; where the register opens they fringe. A third copy
 * sits underneath in transparent ink so the text is selectable and so screen
 * readers get it once, not three times.
 *
 * This is the emphasis of the whole route, so it is spent, not sprayed.
 */
export function InkType({
  children,
  className,
  weight = 1,
  as: Tag = "span",
}: {
  children: string;
  className?: string;
  /** Multiplier on this word's share of the separation. */
  weight?: number;
  as?: "span" | "h1" | "h2" | "div";
}) {
  return (
    <Tag
      className={className ? `${styles.ink} ${className}` : styles.ink}
      style={{ ["--w" as string]: String(weight) }}
    >
      <span className={styles.inkBody}>{children}</span>
      <span className={`${styles.inkLayer} ${styles.inkLayerC}`} aria-hidden="true">
        {children}
      </span>
      <span className={`${styles.inkLayer} ${styles.inkLayerM}`} aria-hidden="true">
        {children}
      </span>
    </Tag>
  );
}

/**
 * A photograph printed in two inks. Exactly the hero's device: the picture is
 * multiplied into a flat of ink, and the two flats are screened back together.
 * In register it is a black and white photograph again; out of register it
 * separates into cyan and magenta ghosts of itself.
 */
export function InkPhoto({
  src,
  alt,
  position = "50% 40%",
  className,
  weight = 1,
  bleed = "0%",
}: {
  src: string;
  alt: string;
  position?: string;
  className?: string;
  weight?: number;
  /** How far the ink runs past the trimmed edge of its window. */
  bleed?: string;
}) {
  const style = {
    ["--w" as string]: String(weight),
    ["--bleed" as string]: bleed,
    ["--pos" as string]: position,
  } as React.CSSProperties;

  return (
    <div
      className={className ? `${styles.photo} ${className}` : styles.photo}
      style={style}
      role="img"
      aria-label={alt}
    >
      <div
        className={`${styles.flat} ${styles.flatC}`}
        style={{
          backgroundImage: `linear-gradient(var(--cyan), var(--cyan)), url(${src})`,
        }}
      />
      <div
        className={`${styles.flat} ${styles.flatM}`}
        style={{
          backgroundImage: `linear-gradient(var(--mag), var(--mag)), url(${src})`,
        }}
      />
    </div>
  );
}

/**
 * The printer's control strip. Solids and tint steps in both inks, plus the
 * overprint patch in the middle where the two cross. The cyan half drifts one
 * way and the magenta half the other, so the strip reads the register at a
 * glance the way a real one does.
 */
export function ColourBar({ className }: { className?: string }) {
  const steps = [1, 0.75, 0.5, 0.25];
  return (
    <div
      className={className ? `${styles.bar} ${className}` : styles.bar}
      aria-hidden="true"
    >
      {steps.map((s) => (
        <span
          key={`c${s}`}
          className={`${styles.patch} ${styles.patchC}`}
          style={{ opacity: s }}
        />
      ))}
      <span className={styles.patchOver}>
        <span className={styles.patchC} />
        <span className={styles.patchM} />
      </span>
      {steps
        .slice()
        .reverse()
        .map((s) => (
          <span
            key={`m${s}`}
            className={`${styles.patch} ${styles.patchM}`}
            style={{ opacity: s }}
          />
        ))}
    </div>
  );
}
