"use client";

/**
 * Contact is the largest hole in the wall.
 *
 * It used to be the address itself cut out of the plaster, which put the one
 * commercially useful string on the page into dark type over a dark
 * photograph. It is now inverted, the way the tour apertures already work: the
 * hole is a wide aperture and the address is the strip of plaster left
 * standing across it. Light letters on a dark room read from across the
 * street, and the section finally looks like it means it.
 *
 * The aperture runs on forty-eight, the slowest count on the page, so it comes
 * home only at the full agreement — and because it is the biggest cut here,
 * that is the moment the whole wall is most obviously one photograph.
 */

import { CITY, EMAIL, LINEUP, LINKS, isPending } from "@/lib/content";
import styles from "./shed.module.css";
import { useCut, useFit, useStage } from "./useWall";

export default function Contact() {
  const glass = useCut<HTMLSpanElement>(48, -0.34, 0, false, "the booking plate");
  const addr = useFit<HTMLSpanElement>({ wFrac: 0.86, hFrac: 0.46 });

  // The largest hole on the page opens the way the tour windows do, and further:
  // from a strip barely deeper than the address itself up to the whole room, as
  // it comes to the middle of the screen. It opens from the bottom, so the one
  // line on this page anybody actually needs is never the thing being revealed.
  const { anchorRef, targetRef } = useStage<HTMLAnchorElement, HTMLSpanElement>({
    span: 0.78,
    eps: 0.005,
    apply: (el, open) => {
      // Never further than the strip the address itself stands on.
      el.style.clipPath = `inset(${((1 - open) * 40).toFixed(1)}% 0% 0% 0%)`;
    },
  });

  // Everything except a link back to the section the visitor is already in.
  const items = LINKS.filter((l) => l.href !== "#contact");
  const dead = items.filter((l) => isPending(l)).map((l) => l.label);

  return (
    <section className={`${styles.section} ${styles.contact}`} id="contact">
      <div className={styles.sectionHead}>
        <h2 className={styles.lbl}>Contact</h2>
        {/* The word that used to be printed inside the aperture. It moved out
            here when the aperture started shuttering, so that nothing needed
            to be read off a strip of wall that is sometimes not there. */}
        <div className={styles.lblK}>Booking &middot; {CITY}</div>
      </div>

      <a
        className={styles.plate}
        href={`mailto:${EMAIL}`}
        aria-label={`Booking — ${EMAIL}`}
        ref={anchorRef}
      >
        <span className={styles.shutter} ref={targetRef} aria-hidden="true">
          <span className={`${styles.glass} ${styles.cWide}`} ref={glass} />
        </span>
        <span className={styles.plateAddr} ref={addr}>
          {EMAIL}
        </span>
      </a>

      <div className={styles.contactFoot}>
        <p className={styles.lineup}>{LINEUP.count}</p>

        <div className={styles.elsewhere}>
          <ul className={styles.links} aria-describedby={dead.length ? "shed-unresolved" : undefined}>
            {items.map((l) =>
              isPending(l) ? (
                <li key={l.label}>
                  <span className={styles.linkDead}>{l.label}</span>
                </li>
              ) : (
                <li key={l.label}>
                  <a className={styles.link} href={l.href}>
                    {l.label}
                  </a>
                </li>
              ),
            )}
          </ul>
          {dead.length ? (
            <p className={styles.linksNote} id="shed-unresolved">
              {dead.join(" and ")} &mdash; not yet knocked through.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
